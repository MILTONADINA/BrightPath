//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_issue_notice_dto.g.dart';

/// TertiaryIssueNoticeDto
///
/// Properties:
/// * [intentId]
/// * [learnerId]
/// * [cohortId]
/// * [projectionVersion] - Projection version the notice is issued from
/// * [policyRuleId] - Approved NOTICE policy version
/// * [wordingKey] - Wording key from the approved policy
/// * [locale]
/// * [audiences]
/// * [channels]
/// * [carriesSensitivePercentage] - True when the wording carries an attendance percentage
/// * [correctsId] - Notice this one corrects (attributable correction)
@BuiltValue()
abstract class TertiaryIssueNoticeDto
    implements Built<TertiaryIssueNoticeDto, TertiaryIssueNoticeDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'cohort_id')
  String get cohortId;

  /// Projection version the notice is issued from
  @BuiltValueField(wireName: r'projection_version')
  String get projectionVersion;

  /// Approved NOTICE policy version
  @BuiltValueField(wireName: r'policy_rule_id')
  String get policyRuleId;

  /// Wording key from the approved policy
  @BuiltValueField(wireName: r'wording_key')
  String get wordingKey;

  @BuiltValueField(wireName: r'locale')
  String get locale;

  @BuiltValueField(wireName: r'audiences')
  BuiltList<TertiaryIssueNoticeDtoAudiencesEnum> get audiences;
  // enum audiencesEnum {  LEARNER,  GUARDIAN,  };

  @BuiltValueField(wireName: r'channels')
  BuiltList<TertiaryIssueNoticeDtoChannelsEnum> get channels;
  // enum channelsEnum {  IN_APP,  EMAIL,  SMS,  };

  /// True when the wording carries an attendance percentage
  @BuiltValueField(wireName: r'carries_sensitive_percentage')
  bool get carriesSensitivePercentage;

  /// Notice this one corrects (attributable correction)
  @BuiltValueField(wireName: r'corrects_id')
  String? get correctsId;

  TertiaryIssueNoticeDto._();

  factory TertiaryIssueNoticeDto([
    void updates(TertiaryIssueNoticeDtoBuilder b),
  ]) = _$TertiaryIssueNoticeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryIssueNoticeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryIssueNoticeDto> get serializer =>
      _$TertiaryIssueNoticeDtoSerializer();
}

class _$TertiaryIssueNoticeDtoSerializer
    implements PrimitiveSerializer<TertiaryIssueNoticeDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryIssueNoticeDto,
    _$TertiaryIssueNoticeDto,
  ];

  @override
  final String wireName = r'TertiaryIssueNoticeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryIssueNoticeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'cohort_id';
    yield serializers.serialize(
      object.cohortId,
      specifiedType: const FullType(String),
    );
    yield r'projection_version';
    yield serializers.serialize(
      object.projectionVersion,
      specifiedType: const FullType(String),
    );
    yield r'policy_rule_id';
    yield serializers.serialize(
      object.policyRuleId,
      specifiedType: const FullType(String),
    );
    yield r'wording_key';
    yield serializers.serialize(
      object.wordingKey,
      specifiedType: const FullType(String),
    );
    yield r'locale';
    yield serializers.serialize(
      object.locale,
      specifiedType: const FullType(String),
    );
    yield r'audiences';
    yield serializers.serialize(
      object.audiences,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryIssueNoticeDtoAudiencesEnum),
      ]),
    );
    yield r'channels';
    yield serializers.serialize(
      object.channels,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryIssueNoticeDtoChannelsEnum),
      ]),
    );
    yield r'carries_sensitive_percentage';
    yield serializers.serialize(
      object.carriesSensitivePercentage,
      specifiedType: const FullType(bool),
    );
    if (object.correctsId != null) {
      yield r'corrects_id';
      yield serializers.serialize(
        object.correctsId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryIssueNoticeDto object, {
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
    required TertiaryIssueNoticeDtoBuilder result,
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
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'cohort_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortId = valueDes;
          break;
        case r'projection_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.projectionVersion = valueDes;
          break;
        case r'policy_rule_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyRuleId = valueDes;
          break;
        case r'wording_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.wordingKey = valueDes;
          break;
        case r'locale':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.locale = valueDes;
          break;
        case r'audiences':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TertiaryIssueNoticeDtoAudiencesEnum),
                    ]),
                  )
                  as BuiltList<TertiaryIssueNoticeDtoAudiencesEnum>;
          result.audiences.replace(valueDes);
          break;
        case r'channels':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TertiaryIssueNoticeDtoChannelsEnum),
                    ]),
                  )
                  as BuiltList<TertiaryIssueNoticeDtoChannelsEnum>;
          result.channels.replace(valueDes);
          break;
        case r'carries_sensitive_percentage':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.carriesSensitivePercentage = valueDes;
          break;
        case r'corrects_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.correctsId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryIssueNoticeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryIssueNoticeDtoBuilder();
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

class TertiaryIssueNoticeDtoAudiencesEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LEARNER')
  static const TertiaryIssueNoticeDtoAudiencesEnum LEARNER =
      _$tertiaryIssueNoticeDtoAudiencesEnum_LEARNER;
  @BuiltValueEnumConst(wireName: r'GUARDIAN')
  static const TertiaryIssueNoticeDtoAudiencesEnum GUARDIAN =
      _$tertiaryIssueNoticeDtoAudiencesEnum_GUARDIAN;

  static Serializer<TertiaryIssueNoticeDtoAudiencesEnum> get serializer =>
      _$tertiaryIssueNoticeDtoAudiencesEnumSerializer;

  const TertiaryIssueNoticeDtoAudiencesEnum._(String name) : super(name);

  static BuiltSet<TertiaryIssueNoticeDtoAudiencesEnum> get values =>
      _$tertiaryIssueNoticeDtoAudiencesEnumValues;
  static TertiaryIssueNoticeDtoAudiencesEnum valueOf(String name) =>
      _$tertiaryIssueNoticeDtoAudiencesEnumValueOf(name);
}

class TertiaryIssueNoticeDtoChannelsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'IN_APP')
  static const TertiaryIssueNoticeDtoChannelsEnum IN_APP =
      _$tertiaryIssueNoticeDtoChannelsEnum_IN_APP;
  @BuiltValueEnumConst(wireName: r'EMAIL')
  static const TertiaryIssueNoticeDtoChannelsEnum EMAIL =
      _$tertiaryIssueNoticeDtoChannelsEnum_EMAIL;
  @BuiltValueEnumConst(wireName: r'SMS')
  static const TertiaryIssueNoticeDtoChannelsEnum SMS =
      _$tertiaryIssueNoticeDtoChannelsEnum_SMS;

  static Serializer<TertiaryIssueNoticeDtoChannelsEnum> get serializer =>
      _$tertiaryIssueNoticeDtoChannelsEnumSerializer;

  const TertiaryIssueNoticeDtoChannelsEnum._(String name) : super(name);

  static BuiltSet<TertiaryIssueNoticeDtoChannelsEnum> get values =>
      _$tertiaryIssueNoticeDtoChannelsEnumValues;
  static TertiaryIssueNoticeDtoChannelsEnum valueOf(String name) =>
      _$tertiaryIssueNoticeDtoChannelsEnumValueOf(name);
}
