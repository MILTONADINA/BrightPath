//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_registration_late_override_result_dto.g.dart';

/// TertiaryRegistrationLateOverrideResultDto
///
/// Properties:
/// * [permissionId]
/// * [policyVersion] - Published override policy version applied
/// * [academicNotation]
/// * [noticeDecision] - Notice decision, recorded separately from the transition
/// * [refundDecision] - Refund decision, recorded separately; no money is applied
@BuiltValue()
abstract class TertiaryRegistrationLateOverrideResultDto
    implements
        Built<
          TertiaryRegistrationLateOverrideResultDto,
          TertiaryRegistrationLateOverrideResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'permission_id')
  String get permissionId;

  /// Published override policy version applied
  @BuiltValueField(wireName: r'policy_version')
  num get policyVersion;

  @BuiltValueField(wireName: r'academic_notation')
  String? get academicNotation;

  /// Notice decision, recorded separately from the transition
  @BuiltValueField(wireName: r'notice_decision')
  TertiaryRegistrationLateOverrideResultDtoNoticeDecisionEnum?
  get noticeDecision;
  // enum noticeDecisionEnum {  pending,  not_required,  };

  /// Refund decision, recorded separately; no money is applied
  @BuiltValueField(wireName: r'refund_decision')
  TertiaryRegistrationLateOverrideResultDtoRefundDecisionEnum?
  get refundDecision;
  // enum refundDecisionEnum {  pending,  not_required,  };

  TertiaryRegistrationLateOverrideResultDto._();

  factory TertiaryRegistrationLateOverrideResultDto([
    void updates(TertiaryRegistrationLateOverrideResultDtoBuilder b),
  ]) = _$TertiaryRegistrationLateOverrideResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryRegistrationLateOverrideResultDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryRegistrationLateOverrideResultDto> get serializer =>
      _$TertiaryRegistrationLateOverrideResultDtoSerializer();
}

class _$TertiaryRegistrationLateOverrideResultDtoSerializer
    implements PrimitiveSerializer<TertiaryRegistrationLateOverrideResultDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryRegistrationLateOverrideResultDto,
    _$TertiaryRegistrationLateOverrideResultDto,
  ];

  @override
  final String wireName = r'TertiaryRegistrationLateOverrideResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryRegistrationLateOverrideResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'permission_id';
    yield serializers.serialize(
      object.permissionId,
      specifiedType: const FullType(String),
    );
    yield r'policy_version';
    yield serializers.serialize(
      object.policyVersion,
      specifiedType: const FullType(num),
    );
    yield r'academic_notation';
    yield object.academicNotation == null
        ? null
        : serializers.serialize(
            object.academicNotation,
            specifiedType: const FullType.nullable(String),
          );
    yield r'notice_decision';
    yield object.noticeDecision == null
        ? null
        : serializers.serialize(
            object.noticeDecision,
            specifiedType: const FullType.nullable(
              TertiaryRegistrationLateOverrideResultDtoNoticeDecisionEnum,
            ),
          );
    yield r'refund_decision';
    yield object.refundDecision == null
        ? null
        : serializers.serialize(
            object.refundDecision,
            specifiedType: const FullType.nullable(
              TertiaryRegistrationLateOverrideResultDtoRefundDecisionEnum,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryRegistrationLateOverrideResultDto object, {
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
    required TertiaryRegistrationLateOverrideResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'permission_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.permissionId = valueDes;
          break;
        case r'policy_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.policyVersion = valueDes;
          break;
        case r'academic_notation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.academicNotation = valueDes;
          break;
        case r'notice_decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      TertiaryRegistrationLateOverrideResultDtoNoticeDecisionEnum,
                    ),
                  )
                  as TertiaryRegistrationLateOverrideResultDtoNoticeDecisionEnum?;
          if (valueDes == null) continue;
          result.noticeDecision = valueDes;
          break;
        case r'refund_decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      TertiaryRegistrationLateOverrideResultDtoRefundDecisionEnum,
                    ),
                  )
                  as TertiaryRegistrationLateOverrideResultDtoRefundDecisionEnum?;
          if (valueDes == null) continue;
          result.refundDecision = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryRegistrationLateOverrideResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryRegistrationLateOverrideResultDtoBuilder();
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

class TertiaryRegistrationLateOverrideResultDtoNoticeDecisionEnum
    extends EnumClass {
  /// Notice decision, recorded separately from the transition
  @BuiltValueEnumConst(wireName: r'pending')
  static const TertiaryRegistrationLateOverrideResultDtoNoticeDecisionEnum
  pending =
      _$tertiaryRegistrationLateOverrideResultDtoNoticeDecisionEnum_pending;

  /// Notice decision, recorded separately from the transition
  @BuiltValueEnumConst(wireName: r'not_required')
  static const TertiaryRegistrationLateOverrideResultDtoNoticeDecisionEnum
  notRequired =
      _$tertiaryRegistrationLateOverrideResultDtoNoticeDecisionEnum_notRequired;

  static Serializer<TertiaryRegistrationLateOverrideResultDtoNoticeDecisionEnum>
  get serializer =>
      _$tertiaryRegistrationLateOverrideResultDtoNoticeDecisionEnumSerializer;

  const TertiaryRegistrationLateOverrideResultDtoNoticeDecisionEnum._(
    String name,
  ) : super(name);

  static BuiltSet<TertiaryRegistrationLateOverrideResultDtoNoticeDecisionEnum>
  get values =>
      _$tertiaryRegistrationLateOverrideResultDtoNoticeDecisionEnumValues;
  static TertiaryRegistrationLateOverrideResultDtoNoticeDecisionEnum valueOf(
    String name,
  ) => _$tertiaryRegistrationLateOverrideResultDtoNoticeDecisionEnumValueOf(
    name,
  );
}

class TertiaryRegistrationLateOverrideResultDtoRefundDecisionEnum
    extends EnumClass {
  /// Refund decision, recorded separately; no money is applied
  @BuiltValueEnumConst(wireName: r'pending')
  static const TertiaryRegistrationLateOverrideResultDtoRefundDecisionEnum
  pending =
      _$tertiaryRegistrationLateOverrideResultDtoRefundDecisionEnum_pending;

  /// Refund decision, recorded separately; no money is applied
  @BuiltValueEnumConst(wireName: r'not_required')
  static const TertiaryRegistrationLateOverrideResultDtoRefundDecisionEnum
  notRequired =
      _$tertiaryRegistrationLateOverrideResultDtoRefundDecisionEnum_notRequired;

  static Serializer<TertiaryRegistrationLateOverrideResultDtoRefundDecisionEnum>
  get serializer =>
      _$tertiaryRegistrationLateOverrideResultDtoRefundDecisionEnumSerializer;

  const TertiaryRegistrationLateOverrideResultDtoRefundDecisionEnum._(
    String name,
  ) : super(name);

  static BuiltSet<TertiaryRegistrationLateOverrideResultDtoRefundDecisionEnum>
  get values =>
      _$tertiaryRegistrationLateOverrideResultDtoRefundDecisionEnumValues;
  static TertiaryRegistrationLateOverrideResultDtoRefundDecisionEnum valueOf(
    String name,
  ) => _$tertiaryRegistrationLateOverrideResultDtoRefundDecisionEnumValueOf(
    name,
  );
}
