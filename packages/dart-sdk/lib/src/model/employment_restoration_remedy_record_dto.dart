//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_restoration_remedy_record_dto.g.dart';

/// EmploymentRestorationRemedyRecordDto
///
/// Properties:
/// * [id]
/// * [restorationId]
/// * [kind]
/// * [status]
/// * [reason]
/// * [reconciledBy]
/// * [reconciledAt]
/// * [requiresSeparateGrant] - True for an access remedy: no grant was recreated; a separate, authorized human grant is required
@BuiltValue()
abstract class EmploymentRestorationRemedyRecordDto
    implements
        Built<
          EmploymentRestorationRemedyRecordDto,
          EmploymentRestorationRemedyRecordDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'restoration_id')
  String get restorationId;

  @BuiltValueField(wireName: r'kind')
  EmploymentRestorationRemedyRecordDtoKindEnum get kind;
  // enum kindEnum {  employment,  access,  custody,  payroll,  };

  @BuiltValueField(wireName: r'status')
  EmploymentRestorationRemedyRecordDtoStatusEnum get status;
  // enum statusEnum {  pending,  reconciled,  };

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  @BuiltValueField(wireName: r'reconciled_by')
  String? get reconciledBy;

  @BuiltValueField(wireName: r'reconciled_at')
  DateTime? get reconciledAt;

  /// True for an access remedy: no grant was recreated; a separate, authorized human grant is required
  @BuiltValueField(wireName: r'requires_separate_grant')
  bool get requiresSeparateGrant;

  EmploymentRestorationRemedyRecordDto._();

  factory EmploymentRestorationRemedyRecordDto([
    void updates(EmploymentRestorationRemedyRecordDtoBuilder b),
  ]) = _$EmploymentRestorationRemedyRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentRestorationRemedyRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentRestorationRemedyRecordDto> get serializer =>
      _$EmploymentRestorationRemedyRecordDtoSerializer();
}

class _$EmploymentRestorationRemedyRecordDtoSerializer
    implements PrimitiveSerializer<EmploymentRestorationRemedyRecordDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentRestorationRemedyRecordDto,
    _$EmploymentRestorationRemedyRecordDto,
  ];

  @override
  final String wireName = r'EmploymentRestorationRemedyRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentRestorationRemedyRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'restoration_id';
    yield serializers.serialize(
      object.restorationId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(
        EmploymentRestorationRemedyRecordDtoKindEnum,
      ),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        EmploymentRestorationRemedyRecordDtoStatusEnum,
      ),
    );
    yield r'reason';
    yield object.reason == null
        ? null
        : serializers.serialize(
            object.reason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'reconciled_by';
    yield object.reconciledBy == null
        ? null
        : serializers.serialize(
            object.reconciledBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'reconciled_at';
    yield object.reconciledAt == null
        ? null
        : serializers.serialize(
            object.reconciledAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'requires_separate_grant';
    yield serializers.serialize(
      object.requiresSeparateGrant,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentRestorationRemedyRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required EmploymentRestorationRemedyRecordDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'restoration_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.restorationId = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EmploymentRestorationRemedyRecordDtoKindEnum,
                    ),
                  )
                  as EmploymentRestorationRemedyRecordDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EmploymentRestorationRemedyRecordDtoStatusEnum,
                    ),
                  )
                  as EmploymentRestorationRemedyRecordDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reason = valueDes;
          break;
        case r'reconciled_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reconciledBy = valueDes;
          break;
        case r'reconciled_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.reconciledAt = valueDes;
          break;
        case r'requires_separate_grant':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.requiresSeparateGrant = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentRestorationRemedyRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentRestorationRemedyRecordDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}

class EmploymentRestorationRemedyRecordDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'employment')
  static const EmploymentRestorationRemedyRecordDtoKindEnum employment =
      _$employmentRestorationRemedyRecordDtoKindEnum_employment;
  @BuiltValueEnumConst(wireName: r'access')
  static const EmploymentRestorationRemedyRecordDtoKindEnum access =
      _$employmentRestorationRemedyRecordDtoKindEnum_access;
  @BuiltValueEnumConst(wireName: r'custody')
  static const EmploymentRestorationRemedyRecordDtoKindEnum custody =
      _$employmentRestorationRemedyRecordDtoKindEnum_custody;
  @BuiltValueEnumConst(wireName: r'payroll')
  static const EmploymentRestorationRemedyRecordDtoKindEnum payroll =
      _$employmentRestorationRemedyRecordDtoKindEnum_payroll;

  static Serializer<EmploymentRestorationRemedyRecordDtoKindEnum>
  get serializer => _$employmentRestorationRemedyRecordDtoKindEnumSerializer;

  const EmploymentRestorationRemedyRecordDtoKindEnum._(String name)
    : super(name);

  static BuiltSet<EmploymentRestorationRemedyRecordDtoKindEnum> get values =>
      _$employmentRestorationRemedyRecordDtoKindEnumValues;
  static EmploymentRestorationRemedyRecordDtoKindEnum valueOf(String name) =>
      _$employmentRestorationRemedyRecordDtoKindEnumValueOf(name);
}

class EmploymentRestorationRemedyRecordDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pending')
  static const EmploymentRestorationRemedyRecordDtoStatusEnum pending =
      _$employmentRestorationRemedyRecordDtoStatusEnum_pending;
  @BuiltValueEnumConst(wireName: r'reconciled')
  static const EmploymentRestorationRemedyRecordDtoStatusEnum reconciled =
      _$employmentRestorationRemedyRecordDtoStatusEnum_reconciled;

  static Serializer<EmploymentRestorationRemedyRecordDtoStatusEnum>
  get serializer => _$employmentRestorationRemedyRecordDtoStatusEnumSerializer;

  const EmploymentRestorationRemedyRecordDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<EmploymentRestorationRemedyRecordDtoStatusEnum> get values =>
      _$employmentRestorationRemedyRecordDtoStatusEnumValues;
  static EmploymentRestorationRemedyRecordDtoStatusEnum valueOf(String name) =>
      _$employmentRestorationRemedyRecordDtoStatusEnumValueOf(name);
}
