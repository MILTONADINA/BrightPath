//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'save_draft_dto.g.dart';

/// SaveDraftDto
///
/// Properties:
/// * [textContent] - The text body of the draft.
/// * [submissionNotes] - Optional note shown to the grader.
@BuiltValue()
abstract class SaveDraftDto
    implements Built<SaveDraftDto, SaveDraftDtoBuilder> {
  /// The text body of the draft.
  @BuiltValueField(wireName: r'text_content')
  String? get textContent;

  /// Optional note shown to the grader.
  @BuiltValueField(wireName: r'submission_notes')
  String? get submissionNotes;

  SaveDraftDto._();

  factory SaveDraftDto([void updates(SaveDraftDtoBuilder b)]) = _$SaveDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SaveDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaveDraftDto> get serializer => _$SaveDraftDtoSerializer();
}

class _$SaveDraftDtoSerializer implements PrimitiveSerializer<SaveDraftDto> {
  @override
  final Iterable<Type> types = const [SaveDraftDto, _$SaveDraftDto];

  @override
  final String wireName = r'SaveDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaveDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.textContent != null) {
      yield r'text_content';
      yield serializers.serialize(
        object.textContent,
        specifiedType: const FullType(String),
      );
    }
    if (object.submissionNotes != null) {
      yield r'submission_notes';
      yield serializers.serialize(
        object.submissionNotes,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SaveDraftDto object, {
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
    required SaveDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'text_content':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.textContent = valueDes;
          break;
        case r'submission_notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.submissionNotes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SaveDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaveDraftDtoBuilder();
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
