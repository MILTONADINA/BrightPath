//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_payroll_correction_version_dto.g.dart';

/// StaffPayrollCorrectionVersionDto
///
/// Properties:
/// * [runId]
/// * [version]
/// * [parentRunId]
/// * [approvedNet] - Exact decimal string
/// * [currency]
/// * [correctionId]
/// * [requestDigest]
/// * [status]
/// * [preparerId]
/// * [approverId]
@BuiltValue()
abstract class StaffPayrollCorrectionVersionDto
    implements
        Built<
          StaffPayrollCorrectionVersionDto,
          StaffPayrollCorrectionVersionDtoBuilder
        > {
  @BuiltValueField(wireName: r'runId')
  String get runId;

  @BuiltValueField(wireName: r'version')
  int get version;

  @BuiltValueField(wireName: r'parentRunId')
  String? get parentRunId;

  /// Exact decimal string
  @BuiltValueField(wireName: r'approvedNet')
  String get approvedNet;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'correctionId')
  String get correctionId;

  @BuiltValueField(wireName: r'requestDigest')
  String? get requestDigest;

  @BuiltValueField(wireName: r'status')
  StaffPayrollCorrectionVersionDtoStatusEnum get status;
  // enum statusEnum {  PENDING,  APPROVED,  };

  @BuiltValueField(wireName: r'preparerId')
  String? get preparerId;

  @BuiltValueField(wireName: r'approverId')
  String? get approverId;

  StaffPayrollCorrectionVersionDto._();

  factory StaffPayrollCorrectionVersionDto([
    void updates(StaffPayrollCorrectionVersionDtoBuilder b),
  ]) = _$StaffPayrollCorrectionVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffPayrollCorrectionVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffPayrollCorrectionVersionDto> get serializer =>
      _$StaffPayrollCorrectionVersionDtoSerializer();
}

class _$StaffPayrollCorrectionVersionDtoSerializer
    implements PrimitiveSerializer<StaffPayrollCorrectionVersionDto> {
  @override
  final Iterable<Type> types = const [
    StaffPayrollCorrectionVersionDto,
    _$StaffPayrollCorrectionVersionDto,
  ];

  @override
  final String wireName = r'StaffPayrollCorrectionVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffPayrollCorrectionVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'runId';
    yield serializers.serialize(
      object.runId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
    yield r'parentRunId';
    yield object.parentRunId == null
        ? null
        : serializers.serialize(
            object.parentRunId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'approvedNet';
    yield serializers.serialize(
      object.approvedNet,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'correctionId';
    yield serializers.serialize(
      object.correctionId,
      specifiedType: const FullType(String),
    );
    if (object.requestDigest != null) {
      yield r'requestDigest';
      yield serializers.serialize(
        object.requestDigest,
        specifiedType: const FullType(String),
      );
    }
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(StaffPayrollCorrectionVersionDtoStatusEnum),
    );
    if (object.preparerId != null) {
      yield r'preparerId';
      yield serializers.serialize(
        object.preparerId,
        specifiedType: const FullType(String),
      );
    }
    if (object.approverId != null) {
      yield r'approverId';
      yield serializers.serialize(
        object.approverId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffPayrollCorrectionVersionDto object, {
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
    required StaffPayrollCorrectionVersionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'runId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.runId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
          break;
        case r'parentRunId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.parentRunId = valueDes;
          break;
        case r'approvedNet':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.approvedNet = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'correctionId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.correctionId = valueDes;
          break;
        case r'requestDigest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestDigest = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      StaffPayrollCorrectionVersionDtoStatusEnum,
                    ),
                  )
                  as StaffPayrollCorrectionVersionDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'preparerId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.preparerId = valueDes;
          break;
        case r'approverId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.approverId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffPayrollCorrectionVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffPayrollCorrectionVersionDtoBuilder();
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

class StaffPayrollCorrectionVersionDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PENDING')
  static const StaffPayrollCorrectionVersionDtoStatusEnum PENDING =
      _$staffPayrollCorrectionVersionDtoStatusEnum_PENDING;
  @BuiltValueEnumConst(wireName: r'APPROVED')
  static const StaffPayrollCorrectionVersionDtoStatusEnum APPROVED =
      _$staffPayrollCorrectionVersionDtoStatusEnum_APPROVED;

  static Serializer<StaffPayrollCorrectionVersionDtoStatusEnum>
  get serializer => _$staffPayrollCorrectionVersionDtoStatusEnumSerializer;

  const StaffPayrollCorrectionVersionDtoStatusEnum._(String name) : super(name);

  static BuiltSet<StaffPayrollCorrectionVersionDtoStatusEnum> get values =>
      _$staffPayrollCorrectionVersionDtoStatusEnumValues;
  static StaffPayrollCorrectionVersionDtoStatusEnum valueOf(String name) =>
      _$staffPayrollCorrectionVersionDtoStatusEnumValueOf(name);
}
