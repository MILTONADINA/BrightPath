//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'contact_paused_error_meta_dto.g.dart';

/// ContactPausedErrorMetaDto
///
/// Properties:
/// * [timestamp]
/// * [path]
/// * [method]
@BuiltValue()
abstract class ContactPausedErrorMetaDto
    implements
        Built<ContactPausedErrorMetaDto, ContactPausedErrorMetaDtoBuilder> {
  @BuiltValueField(wireName: r'timestamp')
  DateTime get timestamp;

  @BuiltValueField(wireName: r'path')
  String get path;

  @BuiltValueField(wireName: r'method')
  String get method;

  ContactPausedErrorMetaDto._();

  factory ContactPausedErrorMetaDto([
    void updates(ContactPausedErrorMetaDtoBuilder b),
  ]) = _$ContactPausedErrorMetaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ContactPausedErrorMetaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ContactPausedErrorMetaDto> get serializer =>
      _$ContactPausedErrorMetaDtoSerializer();
}

class _$ContactPausedErrorMetaDtoSerializer
    implements PrimitiveSerializer<ContactPausedErrorMetaDto> {
  @override
  final Iterable<Type> types = const [
    ContactPausedErrorMetaDto,
    _$ContactPausedErrorMetaDto,
  ];

  @override
  final String wireName = r'ContactPausedErrorMetaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ContactPausedErrorMetaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'timestamp';
    yield serializers.serialize(
      object.timestamp,
      specifiedType: const FullType(DateTime),
    );
    yield r'path';
    yield serializers.serialize(
      object.path,
      specifiedType: const FullType(String),
    );
    yield r'method';
    yield serializers.serialize(
      object.method,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ContactPausedErrorMetaDto object, {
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
    required ContactPausedErrorMetaDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'timestamp':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.timestamp = valueDes;
          break;
        case r'path':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.path = valueDes;
          break;
        case r'method':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.method = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ContactPausedErrorMetaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ContactPausedErrorMetaDtoBuilder();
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
