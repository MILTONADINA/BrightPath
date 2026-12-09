//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'native_offline_journeys_error_meta_dto.g.dart';

/// NativeOfflineJourneysErrorMetaDto
///
/// Properties:
/// * [timestamp]
/// * [path]
/// * [method]
@BuiltValue()
abstract class NativeOfflineJourneysErrorMetaDto
    implements
        Built<
          NativeOfflineJourneysErrorMetaDto,
          NativeOfflineJourneysErrorMetaDtoBuilder
        > {
  @BuiltValueField(wireName: r'timestamp')
  String get timestamp;

  @BuiltValueField(wireName: r'path')
  String get path;

  @BuiltValueField(wireName: r'method')
  String get method;

  NativeOfflineJourneysErrorMetaDto._();

  factory NativeOfflineJourneysErrorMetaDto([
    void updates(NativeOfflineJourneysErrorMetaDtoBuilder b),
  ]) = _$NativeOfflineJourneysErrorMetaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(NativeOfflineJourneysErrorMetaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<NativeOfflineJourneysErrorMetaDto> get serializer =>
      _$NativeOfflineJourneysErrorMetaDtoSerializer();
}

class _$NativeOfflineJourneysErrorMetaDtoSerializer
    implements PrimitiveSerializer<NativeOfflineJourneysErrorMetaDto> {
  @override
  final Iterable<Type> types = const [
    NativeOfflineJourneysErrorMetaDto,
    _$NativeOfflineJourneysErrorMetaDto,
  ];

  @override
  final String wireName = r'NativeOfflineJourneysErrorMetaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    NativeOfflineJourneysErrorMetaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'timestamp';
    yield serializers.serialize(
      object.timestamp,
      specifiedType: const FullType(String),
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
    NativeOfflineJourneysErrorMetaDto object, {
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
    required NativeOfflineJourneysErrorMetaDtoBuilder result,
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
                    specifiedType: const FullType(String),
                  )
                  as String;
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
  NativeOfflineJourneysErrorMetaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = NativeOfflineJourneysErrorMetaDtoBuilder();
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
