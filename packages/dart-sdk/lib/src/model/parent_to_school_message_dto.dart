//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'parent_to_school_message_dto.g.dart';

/// ParentToSchoolMessageDto
///
/// Properties:
/// * [studentId] - Student the message concerns
/// * [body] - Message body to the school
@BuiltValue()
abstract class ParentToSchoolMessageDto
    implements
        Built<ParentToSchoolMessageDto, ParentToSchoolMessageDtoBuilder> {
  /// Student the message concerns
  @BuiltValueField(wireName: r'studentId')
  String get studentId;

  /// Message body to the school
  @BuiltValueField(wireName: r'body')
  String get body;

  ParentToSchoolMessageDto._();

  factory ParentToSchoolMessageDto([
    void updates(ParentToSchoolMessageDtoBuilder b),
  ]) = _$ParentToSchoolMessageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ParentToSchoolMessageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ParentToSchoolMessageDto> get serializer =>
      _$ParentToSchoolMessageDtoSerializer();
}

class _$ParentToSchoolMessageDtoSerializer
    implements PrimitiveSerializer<ParentToSchoolMessageDto> {
  @override
  final Iterable<Type> types = const [
    ParentToSchoolMessageDto,
    _$ParentToSchoolMessageDto,
  ];

  @override
  final String wireName = r'ParentToSchoolMessageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ParentToSchoolMessageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'studentId';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'body';
    yield serializers.serialize(
      object.body,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ParentToSchoolMessageDto object, {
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
    required ParentToSchoolMessageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'studentId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'body':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.body = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ParentToSchoolMessageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ParentToSchoolMessageDtoBuilder();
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
