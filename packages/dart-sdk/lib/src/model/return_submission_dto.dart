//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'return_submission_dto.g.dart';

/// ReturnSubmissionDto
///
/// Properties:
/// * [feedback] - Feedback shown to the student.
@BuiltValue()
abstract class ReturnSubmissionDto
    implements Built<ReturnSubmissionDto, ReturnSubmissionDtoBuilder> {
  /// Feedback shown to the student.
  @BuiltValueField(wireName: r'feedback')
  String? get feedback;

  ReturnSubmissionDto._();

  factory ReturnSubmissionDto([void updates(ReturnSubmissionDtoBuilder b)]) =
      _$ReturnSubmissionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReturnSubmissionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReturnSubmissionDto> get serializer =>
      _$ReturnSubmissionDtoSerializer();
}

class _$ReturnSubmissionDtoSerializer
    implements PrimitiveSerializer<ReturnSubmissionDto> {
  @override
  final Iterable<Type> types = const [
    ReturnSubmissionDto,
    _$ReturnSubmissionDto,
  ];

  @override
  final String wireName = r'ReturnSubmissionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReturnSubmissionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.feedback != null) {
      yield r'feedback';
      yield serializers.serialize(
        object.feedback,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ReturnSubmissionDto object, {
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
    required ReturnSubmissionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'feedback':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.feedback = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReturnSubmissionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReturnSubmissionDtoBuilder();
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
