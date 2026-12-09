//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_analytics_risk_alert_cue_row_dto.g.dart';

/// LmsAnalyticsRiskAlertCueRowDto
///
/// Properties:
/// * [alertId]
/// * [studentId]
/// * [state]
/// * [reasonCodes] - Explainable reason codes
/// * [limits] - Limits statement shown to the reviewer
/// * [reviewRequired] - Always true: a person must review
/// * [createdAt]
@BuiltValue()
abstract class LmsAnalyticsRiskAlertCueRowDto
    implements
        Built<
          LmsAnalyticsRiskAlertCueRowDto,
          LmsAnalyticsRiskAlertCueRowDtoBuilder
        > {
  @BuiltValueField(wireName: r'alertId')
  String get alertId;

  @BuiltValueField(wireName: r'studentId')
  String get studentId;

  @BuiltValueField(wireName: r'state')
  LmsAnalyticsRiskAlertCueRowDtoStateEnum get state;
  // enum stateEnum {  SUGGESTED,  UNDER_REVIEW,  DISMISSED,  };

  /// Explainable reason codes
  @BuiltValueField(wireName: r'reasonCodes')
  BuiltList<String> get reasonCodes;

  /// Limits statement shown to the reviewer
  @BuiltValueField(wireName: r'limits')
  String get limits;

  /// Always true: a person must review
  @BuiltValueField(wireName: r'reviewRequired')
  bool get reviewRequired;

  @BuiltValueField(wireName: r'createdAt')
  DateTime? get createdAt;

  LmsAnalyticsRiskAlertCueRowDto._();

  factory LmsAnalyticsRiskAlertCueRowDto([
    void updates(LmsAnalyticsRiskAlertCueRowDtoBuilder b),
  ]) = _$LmsAnalyticsRiskAlertCueRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAnalyticsRiskAlertCueRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAnalyticsRiskAlertCueRowDto> get serializer =>
      _$LmsAnalyticsRiskAlertCueRowDtoSerializer();
}

class _$LmsAnalyticsRiskAlertCueRowDtoSerializer
    implements PrimitiveSerializer<LmsAnalyticsRiskAlertCueRowDto> {
  @override
  final Iterable<Type> types = const [
    LmsAnalyticsRiskAlertCueRowDto,
    _$LmsAnalyticsRiskAlertCueRowDto,
  ];

  @override
  final String wireName = r'LmsAnalyticsRiskAlertCueRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAnalyticsRiskAlertCueRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'alertId';
    yield serializers.serialize(
      object.alertId,
      specifiedType: const FullType(String),
    );
    yield r'studentId';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(LmsAnalyticsRiskAlertCueRowDtoStateEnum),
    );
    yield r'reasonCodes';
    yield serializers.serialize(
      object.reasonCodes,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'limits';
    yield serializers.serialize(
      object.limits,
      specifiedType: const FullType(String),
    );
    yield r'reviewRequired';
    yield serializers.serialize(
      object.reviewRequired,
      specifiedType: const FullType(bool),
    );
    yield r'createdAt';
    yield object.createdAt == null
        ? null
        : serializers.serialize(
            object.createdAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAnalyticsRiskAlertCueRowDto object, {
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
    required LmsAnalyticsRiskAlertCueRowDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'alertId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.alertId = valueDes;
          break;
        case r'studentId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsAnalyticsRiskAlertCueRowDtoStateEnum,
                    ),
                  )
                  as LmsAnalyticsRiskAlertCueRowDtoStateEnum;
          result.state = valueDes;
          break;
        case r'reasonCodes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.reasonCodes.replace(valueDes);
          break;
        case r'limits':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.limits = valueDes;
          break;
        case r'reviewRequired':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.reviewRequired = valueDes;
          break;
        case r'createdAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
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
  LmsAnalyticsRiskAlertCueRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAnalyticsRiskAlertCueRowDtoBuilder();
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

class LmsAnalyticsRiskAlertCueRowDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SUGGESTED')
  static const LmsAnalyticsRiskAlertCueRowDtoStateEnum SUGGESTED =
      _$lmsAnalyticsRiskAlertCueRowDtoStateEnum_SUGGESTED;
  @BuiltValueEnumConst(wireName: r'UNDER_REVIEW')
  static const LmsAnalyticsRiskAlertCueRowDtoStateEnum UNDER_REVIEW =
      _$lmsAnalyticsRiskAlertCueRowDtoStateEnum_UNDER_REVIEW;
  @BuiltValueEnumConst(wireName: r'DISMISSED')
  static const LmsAnalyticsRiskAlertCueRowDtoStateEnum DISMISSED =
      _$lmsAnalyticsRiskAlertCueRowDtoStateEnum_DISMISSED;

  static Serializer<LmsAnalyticsRiskAlertCueRowDtoStateEnum> get serializer =>
      _$lmsAnalyticsRiskAlertCueRowDtoStateEnumSerializer;

  const LmsAnalyticsRiskAlertCueRowDtoStateEnum._(String name) : super(name);

  static BuiltSet<LmsAnalyticsRiskAlertCueRowDtoStateEnum> get values =>
      _$lmsAnalyticsRiskAlertCueRowDtoStateEnumValues;
  static LmsAnalyticsRiskAlertCueRowDtoStateEnum valueOf(String name) =>
      _$lmsAnalyticsRiskAlertCueRowDtoStateEnumValueOf(name);
}
