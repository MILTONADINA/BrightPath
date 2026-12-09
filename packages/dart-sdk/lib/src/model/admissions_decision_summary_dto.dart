//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_decision_summary_dto.g.dart';

/// AdmissionsDecisionSummaryDto
///
/// Properties:
/// * [id]
/// * [outcome]
/// * [decisionVersion]
/// * [noticeState]
/// * [createdAt]
@BuiltValue()
abstract class AdmissionsDecisionSummaryDto
    implements
        Built<
          AdmissionsDecisionSummaryDto,
          AdmissionsDecisionSummaryDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'outcome')
  String get outcome;

  @BuiltValueField(wireName: r'decision_version')
  num get decisionVersion;

  @BuiltValueField(wireName: r'notice_state')
  String get noticeState;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AdmissionsDecisionSummaryDto._();

  factory AdmissionsDecisionSummaryDto([
    void updates(AdmissionsDecisionSummaryDtoBuilder b),
  ]) = _$AdmissionsDecisionSummaryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsDecisionSummaryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsDecisionSummaryDto> get serializer =>
      _$AdmissionsDecisionSummaryDtoSerializer();
}

class _$AdmissionsDecisionSummaryDtoSerializer
    implements PrimitiveSerializer<AdmissionsDecisionSummaryDto> {
  @override
  final Iterable<Type> types = const [
    AdmissionsDecisionSummaryDto,
    _$AdmissionsDecisionSummaryDto,
  ];

  @override
  final String wireName = r'AdmissionsDecisionSummaryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsDecisionSummaryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(String),
    );
    yield r'decision_version';
    yield serializers.serialize(
      object.decisionVersion,
      specifiedType: const FullType(num),
    );
    yield r'notice_state';
    yield serializers.serialize(
      object.noticeState,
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
    AdmissionsDecisionSummaryDto object, {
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
    required AdmissionsDecisionSummaryDtoBuilder result,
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
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.outcome = valueDes;
          break;
        case r'decision_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.decisionVersion = valueDes;
          break;
        case r'notice_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.noticeState = valueDes;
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
  AdmissionsDecisionSummaryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsDecisionSummaryDtoBuilder();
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
