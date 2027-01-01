//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'retention_rule_view_dto.g.dart';

/// RetentionRuleViewDto
///
/// Properties:
/// * [id]
/// * [version]
/// * [state]
/// * [periodDays]
/// * [lawfulBasis]
/// * [basisReason]
/// * [draftedBy]
/// * [approvedBy]
/// * [approvedAt]
/// * [validFrom]
/// * [validTo]
/// * [terminatedBy]
/// * [terminateReason]
@BuiltValue()
abstract class RetentionRuleViewDto
    implements Built<RetentionRuleViewDto, RetentionRuleViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'state')
  RetentionRuleViewDtoStateEnum get state;
  // enum stateEnum {  draft,  live,  ended,  };

  @BuiltValueField(wireName: r'period_days')
  num get periodDays;

  @BuiltValueField(wireName: r'lawful_basis')
  String get lawfulBasis;

  @BuiltValueField(wireName: r'basis_reason')
  String get basisReason;

  @BuiltValueField(wireName: r'drafted_by')
  String? get draftedBy;

  @BuiltValueField(wireName: r'approved_by')
  String? get approvedBy;

  @BuiltValueField(wireName: r'approved_at')
  DateTime? get approvedAt;

  @BuiltValueField(wireName: r'valid_from')
  DateTime? get validFrom;

  @BuiltValueField(wireName: r'valid_to')
  DateTime? get validTo;

  @BuiltValueField(wireName: r'terminated_by')
  String? get terminatedBy;

  @BuiltValueField(wireName: r'terminate_reason')
  String? get terminateReason;

  RetentionRuleViewDto._();

  factory RetentionRuleViewDto([void updates(RetentionRuleViewDtoBuilder b)]) =
      _$RetentionRuleViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RetentionRuleViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RetentionRuleViewDto> get serializer =>
      _$RetentionRuleViewDtoSerializer();
}

class _$RetentionRuleViewDtoSerializer
    implements PrimitiveSerializer<RetentionRuleViewDto> {
  @override
  final Iterable<Type> types = const [
    RetentionRuleViewDto,
    _$RetentionRuleViewDto
  ];

  @override
  final String wireName = r'RetentionRuleViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RetentionRuleViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(RetentionRuleViewDtoStateEnum),
    );
    yield r'period_days';
    yield serializers.serialize(
      object.periodDays,
      specifiedType: const FullType(num),
    );
    yield r'lawful_basis';
    yield serializers.serialize(
      object.lawfulBasis,
      specifiedType: const FullType(String),
    );
    yield r'basis_reason';
    yield serializers.serialize(
      object.basisReason,
      specifiedType: const FullType(String),
    );
    yield r'drafted_by';
    yield object.draftedBy == null
        ? null
        : serializers.serialize(
            object.draftedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'approved_by';
    yield object.approvedBy == null
        ? null
        : serializers.serialize(
            object.approvedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'approved_at';
    yield object.approvedAt == null
        ? null
        : serializers.serialize(
            object.approvedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'valid_from';
    yield object.validFrom == null
        ? null
        : serializers.serialize(
            object.validFrom,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'valid_to';
    yield object.validTo == null
        ? null
        : serializers.serialize(
            object.validTo,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'terminated_by';
    yield object.terminatedBy == null
        ? null
        : serializers.serialize(
            object.terminatedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'terminate_reason';
    yield object.terminateReason == null
        ? null
        : serializers.serialize(
            object.terminateReason,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    RetentionRuleViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required RetentionRuleViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(RetentionRuleViewDtoStateEnum),
          ) as RetentionRuleViewDtoStateEnum;
          result.state = valueDes;
          break;
        case r'period_days':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.periodDays = valueDes;
          break;
        case r'lawful_basis':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.lawfulBasis = valueDes;
          break;
        case r'basis_reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.basisReason = valueDes;
          break;
        case r'drafted_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.draftedBy = valueDes;
          break;
        case r'approved_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.approvedBy = valueDes;
          break;
        case r'approved_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.approvedAt = valueDes;
          break;
        case r'valid_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.validFrom = valueDes;
          break;
        case r'valid_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.validTo = valueDes;
          break;
        case r'terminated_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.terminatedBy = valueDes;
          break;
        case r'terminate_reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.terminateReason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RetentionRuleViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RetentionRuleViewDtoBuilder();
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

class RetentionRuleViewDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const RetentionRuleViewDtoStateEnum draft =
      _$retentionRuleViewDtoStateEnum_draft;
  @BuiltValueEnumConst(wireName: r'live')
  static const RetentionRuleViewDtoStateEnum live =
      _$retentionRuleViewDtoStateEnum_live;
  @BuiltValueEnumConst(wireName: r'ended')
  static const RetentionRuleViewDtoStateEnum ended =
      _$retentionRuleViewDtoStateEnum_ended;

  static Serializer<RetentionRuleViewDtoStateEnum> get serializer =>
      _$retentionRuleViewDtoStateEnumSerializer;

  const RetentionRuleViewDtoStateEnum._(String name) : super(name);

  static BuiltSet<RetentionRuleViewDtoStateEnum> get values =>
      _$retentionRuleViewDtoStateEnumValues;
  static RetentionRuleViewDtoStateEnum valueOf(String name) =>
      _$retentionRuleViewDtoStateEnumValueOf(name);
}
