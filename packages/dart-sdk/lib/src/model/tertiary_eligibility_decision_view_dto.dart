//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_eligibility_decision_view_dto.g.dart';

/// TertiaryEligibilityDecisionViewDto
///
/// Properties:
/// * [id]
/// * [learnerId]
/// * [examRef]
/// * [examVersion]
/// * [ruleId]
/// * [projectionVersion]
/// * [numerator]
/// * [denominator]
/// * [versionNo]
/// * [state]
/// * [kind]
/// * [reason]
/// * [noticeReference]
/// * [appealWindowEnds]
/// * [overrideExpires]
/// * [supersedesId]
/// * [decidedBy]
/// * [createdAt]
@BuiltValue()
abstract class TertiaryEligibilityDecisionViewDto
    implements
        Built<
          TertiaryEligibilityDecisionViewDto,
          TertiaryEligibilityDecisionViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'exam_ref')
  String get examRef;

  @BuiltValueField(wireName: r'exam_version')
  num get examVersion;

  @BuiltValueField(wireName: r'rule_id')
  String get ruleId;

  @BuiltValueField(wireName: r'projection_version')
  String get projectionVersion;

  @BuiltValueField(wireName: r'numerator')
  JsonObject? get numerator;

  @BuiltValueField(wireName: r'denominator')
  num get denominator;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'state')
  TertiaryEligibilityDecisionViewDtoStateEnum get state;
  // enum stateEnum {  ELIGIBLE,  INELIGIBLE,  PENDING,  UNDER_REVIEW,  APPEALED,  OVERRIDDEN,  };

  @BuiltValueField(wireName: r'kind')
  TertiaryEligibilityDecisionViewDtoKindEnum get kind;
  // enum kindEnum {  DECISION,  OVERRIDE,  CORRECTION,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'notice_reference')
  String? get noticeReference;

  @BuiltValueField(wireName: r'appeal_window_ends')
  DateTime? get appealWindowEnds;

  @BuiltValueField(wireName: r'override_expires')
  DateTime? get overrideExpires;

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  @BuiltValueField(wireName: r'decided_by')
  String get decidedBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  TertiaryEligibilityDecisionViewDto._();

  factory TertiaryEligibilityDecisionViewDto([
    void updates(TertiaryEligibilityDecisionViewDtoBuilder b),
  ]) = _$TertiaryEligibilityDecisionViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryEligibilityDecisionViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryEligibilityDecisionViewDto> get serializer =>
      _$TertiaryEligibilityDecisionViewDtoSerializer();
}

class _$TertiaryEligibilityDecisionViewDtoSerializer
    implements PrimitiveSerializer<TertiaryEligibilityDecisionViewDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryEligibilityDecisionViewDto,
    _$TertiaryEligibilityDecisionViewDto,
  ];

  @override
  final String wireName = r'TertiaryEligibilityDecisionViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryEligibilityDecisionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'exam_ref';
    yield serializers.serialize(
      object.examRef,
      specifiedType: const FullType(String),
    );
    yield r'exam_version';
    yield serializers.serialize(
      object.examVersion,
      specifiedType: const FullType(num),
    );
    yield r'rule_id';
    yield serializers.serialize(
      object.ruleId,
      specifiedType: const FullType(String),
    );
    yield r'projection_version';
    yield serializers.serialize(
      object.projectionVersion,
      specifiedType: const FullType(String),
    );
    yield r'numerator';
    yield object.numerator == null
        ? null
        : serializers.serialize(
            object.numerator,
            specifiedType: const FullType.nullable(JsonObject),
          );
    yield r'denominator';
    yield serializers.serialize(
      object.denominator,
      specifiedType: const FullType(num),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        TertiaryEligibilityDecisionViewDtoStateEnum,
      ),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(TertiaryEligibilityDecisionViewDtoKindEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'notice_reference';
    yield object.noticeReference == null
        ? null
        : serializers.serialize(
            object.noticeReference,
            specifiedType: const FullType.nullable(String),
          );
    yield r'appeal_window_ends';
    yield object.appealWindowEnds == null
        ? null
        : serializers.serialize(
            object.appealWindowEnds,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'override_expires';
    yield object.overrideExpires == null
        ? null
        : serializers.serialize(
            object.overrideExpires,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'supersedes_id';
    yield object.supersedesId == null
        ? null
        : serializers.serialize(
            object.supersedesId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'decided_by';
    yield serializers.serialize(
      object.decidedBy,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryEligibilityDecisionViewDto object, {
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
    required TertiaryEligibilityDecisionViewDtoBuilder result,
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
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'exam_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.examRef = valueDes;
          break;
        case r'exam_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.examVersion = valueDes;
          break;
        case r'rule_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ruleId = valueDes;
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
        case r'numerator':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.numerator = valueDes;
          break;
        case r'denominator':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.denominator = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryEligibilityDecisionViewDtoStateEnum,
                    ),
                  )
                  as TertiaryEligibilityDecisionViewDtoStateEnum;
          result.state = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryEligibilityDecisionViewDtoKindEnum,
                    ),
                  )
                  as TertiaryEligibilityDecisionViewDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'notice_reference':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.noticeReference = valueDes;
          break;
        case r'appeal_window_ends':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.appealWindowEnds = valueDes;
          break;
        case r'override_expires':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.overrideExpires = valueDes;
          break;
        case r'supersedes_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedesId = valueDes;
          break;
        case r'decided_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.decidedBy = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryEligibilityDecisionViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryEligibilityDecisionViewDtoBuilder();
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

class TertiaryEligibilityDecisionViewDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ELIGIBLE')
  static const TertiaryEligibilityDecisionViewDtoStateEnum ELIGIBLE =
      _$tertiaryEligibilityDecisionViewDtoStateEnum_ELIGIBLE;
  @BuiltValueEnumConst(wireName: r'INELIGIBLE')
  static const TertiaryEligibilityDecisionViewDtoStateEnum INELIGIBLE =
      _$tertiaryEligibilityDecisionViewDtoStateEnum_INELIGIBLE;
  @BuiltValueEnumConst(wireName: r'PENDING')
  static const TertiaryEligibilityDecisionViewDtoStateEnum PENDING =
      _$tertiaryEligibilityDecisionViewDtoStateEnum_PENDING;
  @BuiltValueEnumConst(wireName: r'UNDER_REVIEW')
  static const TertiaryEligibilityDecisionViewDtoStateEnum UNDER_REVIEW =
      _$tertiaryEligibilityDecisionViewDtoStateEnum_UNDER_REVIEW;
  @BuiltValueEnumConst(wireName: r'APPEALED')
  static const TertiaryEligibilityDecisionViewDtoStateEnum APPEALED =
      _$tertiaryEligibilityDecisionViewDtoStateEnum_APPEALED;
  @BuiltValueEnumConst(wireName: r'OVERRIDDEN')
  static const TertiaryEligibilityDecisionViewDtoStateEnum OVERRIDDEN =
      _$tertiaryEligibilityDecisionViewDtoStateEnum_OVERRIDDEN;

  static Serializer<TertiaryEligibilityDecisionViewDtoStateEnum>
  get serializer => _$tertiaryEligibilityDecisionViewDtoStateEnumSerializer;

  const TertiaryEligibilityDecisionViewDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryEligibilityDecisionViewDtoStateEnum> get values =>
      _$tertiaryEligibilityDecisionViewDtoStateEnumValues;
  static TertiaryEligibilityDecisionViewDtoStateEnum valueOf(String name) =>
      _$tertiaryEligibilityDecisionViewDtoStateEnumValueOf(name);
}

class TertiaryEligibilityDecisionViewDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DECISION')
  static const TertiaryEligibilityDecisionViewDtoKindEnum DECISION =
      _$tertiaryEligibilityDecisionViewDtoKindEnum_DECISION;
  @BuiltValueEnumConst(wireName: r'OVERRIDE')
  static const TertiaryEligibilityDecisionViewDtoKindEnum OVERRIDE =
      _$tertiaryEligibilityDecisionViewDtoKindEnum_OVERRIDE;
  @BuiltValueEnumConst(wireName: r'CORRECTION')
  static const TertiaryEligibilityDecisionViewDtoKindEnum CORRECTION =
      _$tertiaryEligibilityDecisionViewDtoKindEnum_CORRECTION;

  static Serializer<TertiaryEligibilityDecisionViewDtoKindEnum>
  get serializer => _$tertiaryEligibilityDecisionViewDtoKindEnumSerializer;

  const TertiaryEligibilityDecisionViewDtoKindEnum._(String name) : super(name);

  static BuiltSet<TertiaryEligibilityDecisionViewDtoKindEnum> get values =>
      _$tertiaryEligibilityDecisionViewDtoKindEnumValues;
  static TertiaryEligibilityDecisionViewDtoKindEnum valueOf(String name) =>
      _$tertiaryEligibilityDecisionViewDtoKindEnumValueOf(name);
}
