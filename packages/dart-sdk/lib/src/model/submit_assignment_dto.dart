//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'submit_assignment_dto.g.dart';

/// SubmitAssignmentDto
///
/// Properties:
/// * [submissionText]
/// * [fileUrls]
@BuiltValue()
abstract class SubmitAssignmentDto
    implements Built<SubmitAssignmentDto, SubmitAssignmentDtoBuilder> {
  @BuiltValueField(wireName: r'submission_text')
  String? get submissionText;

  @BuiltValueField(wireName: r'file_urls')
  BuiltList<String>? get fileUrls;

  SubmitAssignmentDto._();

  factory SubmitAssignmentDto([void updates(SubmitAssignmentDtoBuilder b)]) =
      _$SubmitAssignmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SubmitAssignmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SubmitAssignmentDto> get serializer =>
      _$SubmitAssignmentDtoSerializer();
}

class _$SubmitAssignmentDtoSerializer
    implements PrimitiveSerializer<SubmitAssignmentDto> {
  @override
  final Iterable<Type> types = const [
    SubmitAssignmentDto,
    _$SubmitAssignmentDto,
  ];

  @override
  final String wireName = r'SubmitAssignmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SubmitAssignmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.submissionText != null) {
      yield r'submission_text';
      yield serializers.serialize(
        object.submissionText,
        specifiedType: const FullType(String),
      );
    }
    if (object.fileUrls != null) {
      yield r'file_urls';
      yield serializers.serialize(
        object.fileUrls,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SubmitAssignmentDto object, {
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
    required SubmitAssignmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'submission_text':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.submissionText = valueDes;
          break;
        case r'file_urls':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.fileUrls.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SubmitAssignmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SubmitAssignmentDtoBuilder();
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
