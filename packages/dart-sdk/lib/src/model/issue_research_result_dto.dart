//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/result_reason_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'issue_research_result_dto.g.dart';

/// IssueResearchResultDto
///
/// Properties:
/// * [intentId] - Idempotency key
/// * [outcomeLabel] - Outcome the graduate board issues for the project
/// * [reasons] - Reasons, each with its source reference (at least one)
@BuiltValue()
abstract class IssueResearchResultDto
    implements Built<IssueResearchResultDto, IssueResearchResultDtoBuilder> {
  /// Idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Outcome the graduate board issues for the project
  @BuiltValueField(wireName: r'outcome_label')
  String get outcomeLabel;

  /// Reasons, each with its source reference (at least one)
  @BuiltValueField(wireName: r'reasons')
  BuiltList<ResultReasonDto> get reasons;

  IssueResearchResultDto._();

  factory IssueResearchResultDto([
    void updates(IssueResearchResultDtoBuilder b),
  ]) = _$IssueResearchResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IssueResearchResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IssueResearchResultDto> get serializer =>
      _$IssueResearchResultDtoSerializer();
}

class _$IssueResearchResultDtoSerializer
    implements PrimitiveSerializer<IssueResearchResultDto> {
  @override
  final Iterable<Type> types = const [
    IssueResearchResultDto,
    _$IssueResearchResultDto,
  ];

  @override
  final String wireName = r'IssueResearchResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IssueResearchResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'outcome_label';
    yield serializers.serialize(
      object.outcomeLabel,
      specifiedType: const FullType(String),
    );
    yield r'reasons';
    yield serializers.serialize(
      object.reasons,
      specifiedType: const FullType(BuiltList, [FullType(ResultReasonDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IssueResearchResultDto object, {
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
    required IssueResearchResultDtoBuilder result,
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
        case r'outcome_label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.outcomeLabel = valueDes;
          break;
        case r'reasons':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ResultReasonDto),
                    ]),
                  )
                  as BuiltList<ResultReasonDto>;
          result.reasons.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IssueResearchResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IssueResearchResultDtoBuilder();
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
