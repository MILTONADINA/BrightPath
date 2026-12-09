//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ict_integration_change_review_dto.g.dart';

/// IctIntegrationChangeReviewDto
///
/// Properties:
/// * [intentId] - Client intent id (ZERO_OR_ONE)
/// * [version] - Version the reviewer read (compare-and-set)
/// * [decision]
/// * [providerAccountRef] - Provider account the reviewer saw; bound by the review
/// * [environment] - Environment the reviewer saw; bound by the review
/// * [reviewerEvidenceRef] - Opaque reference to the reviewer evidence
@BuiltValue()
abstract class IctIntegrationChangeReviewDto
    implements
        Built<
          IctIntegrationChangeReviewDto,
          IctIntegrationChangeReviewDtoBuilder
        > {
  /// Client intent id (ZERO_OR_ONE)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Version the reviewer read (compare-and-set)
  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'decision')
  IctIntegrationChangeReviewDtoDecisionEnum get decision;
  // enum decisionEnum {  approve,  reject,  };

  /// Provider account the reviewer saw; bound by the review
  @BuiltValueField(wireName: r'provider_account_ref')
  String get providerAccountRef;

  /// Environment the reviewer saw; bound by the review
  @BuiltValueField(wireName: r'environment')
  String get environment;

  /// Opaque reference to the reviewer evidence
  @BuiltValueField(wireName: r'reviewer_evidence_ref')
  String get reviewerEvidenceRef;

  IctIntegrationChangeReviewDto._();

  factory IctIntegrationChangeReviewDto([
    void updates(IctIntegrationChangeReviewDtoBuilder b),
  ]) = _$IctIntegrationChangeReviewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IctIntegrationChangeReviewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IctIntegrationChangeReviewDto> get serializer =>
      _$IctIntegrationChangeReviewDtoSerializer();
}

class _$IctIntegrationChangeReviewDtoSerializer
    implements PrimitiveSerializer<IctIntegrationChangeReviewDto> {
  @override
  final Iterable<Type> types = const [
    IctIntegrationChangeReviewDto,
    _$IctIntegrationChangeReviewDto,
  ];

  @override
  final String wireName = r'IctIntegrationChangeReviewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IctIntegrationChangeReviewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(IctIntegrationChangeReviewDtoDecisionEnum),
    );
    yield r'provider_account_ref';
    yield serializers.serialize(
      object.providerAccountRef,
      specifiedType: const FullType(String),
    );
    yield r'environment';
    yield serializers.serialize(
      object.environment,
      specifiedType: const FullType(String),
    );
    yield r'reviewer_evidence_ref';
    yield serializers.serialize(
      object.reviewerEvidenceRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IctIntegrationChangeReviewDto object, {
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
    required IctIntegrationChangeReviewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      IctIntegrationChangeReviewDtoDecisionEnum,
                    ),
                  )
                  as IctIntegrationChangeReviewDtoDecisionEnum;
          result.decision = valueDes;
          break;
        case r'provider_account_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.providerAccountRef = valueDes;
          break;
        case r'environment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.environment = valueDes;
          break;
        case r'reviewer_evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reviewerEvidenceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IctIntegrationChangeReviewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IctIntegrationChangeReviewDtoBuilder();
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

class IctIntegrationChangeReviewDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'approve')
  static const IctIntegrationChangeReviewDtoDecisionEnum approve =
      _$ictIntegrationChangeReviewDtoDecisionEnum_approve;
  @BuiltValueEnumConst(wireName: r'reject')
  static const IctIntegrationChangeReviewDtoDecisionEnum reject =
      _$ictIntegrationChangeReviewDtoDecisionEnum_reject;

  static Serializer<IctIntegrationChangeReviewDtoDecisionEnum> get serializer =>
      _$ictIntegrationChangeReviewDtoDecisionEnumSerializer;

  const IctIntegrationChangeReviewDtoDecisionEnum._(String name) : super(name);

  static BuiltSet<IctIntegrationChangeReviewDtoDecisionEnum> get values =>
      _$ictIntegrationChangeReviewDtoDecisionEnumValues;
  static IctIntegrationChangeReviewDtoDecisionEnum valueOf(String name) =>
      _$ictIntegrationChangeReviewDtoDecisionEnumValueOf(name);
}
