//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'issue_transcript_dto.g.dart';

/// IssueTranscriptDto
///
/// Properties:
/// * [intentId] - Client idempotency key
/// * [issuerId] - Configured transcript issuer identifier
/// * [requestedFields] - Fields to include; must be permitted by the issuer approved schema. Closed catalogue: learner_name, student_number, programme_name, courses, credits_earned, cumulative_gpa, completion_status, issue_date.
@BuiltValue()
abstract class IssueTranscriptDto
    implements Built<IssueTranscriptDto, IssueTranscriptDtoBuilder> {
  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Configured transcript issuer identifier
  @BuiltValueField(wireName: r'issuer_id')
  String get issuerId;

  /// Fields to include; must be permitted by the issuer approved schema. Closed catalogue: learner_name, student_number, programme_name, courses, credits_earned, cumulative_gpa, completion_status, issue_date.
  @BuiltValueField(wireName: r'requested_fields')
  BuiltList<String> get requestedFields;

  IssueTranscriptDto._();

  factory IssueTranscriptDto([void updates(IssueTranscriptDtoBuilder b)]) =
      _$IssueTranscriptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IssueTranscriptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IssueTranscriptDto> get serializer =>
      _$IssueTranscriptDtoSerializer();
}

class _$IssueTranscriptDtoSerializer
    implements PrimitiveSerializer<IssueTranscriptDto> {
  @override
  final Iterable<Type> types = const [IssueTranscriptDto, _$IssueTranscriptDto];

  @override
  final String wireName = r'IssueTranscriptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IssueTranscriptDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'issuer_id';
    yield serializers.serialize(
      object.issuerId,
      specifiedType: const FullType(String),
    );
    yield r'requested_fields';
    yield serializers.serialize(
      object.requestedFields,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IssueTranscriptDto object, {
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
    required IssueTranscriptDtoBuilder result,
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
        case r'issuer_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.issuerId = valueDes;
          break;
        case r'requested_fields':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.requestedFields.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IssueTranscriptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IssueTranscriptDtoBuilder();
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
