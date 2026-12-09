//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/native_offline_journeys_error_body_dto.dart';
import 'package:brightpath_api/src/model/native_offline_journeys_error_meta_dto.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'native_offline_journeys_error_envelope_dto.g.dart';

/// NativeOfflineJourneysErrorEnvelopeDto
///
/// Properties:
/// * [success]
/// * [data]
/// * [error]
/// * [meta]
@BuiltValue()
abstract class NativeOfflineJourneysErrorEnvelopeDto
    implements
        Built<
          NativeOfflineJourneysErrorEnvelopeDto,
          NativeOfflineJourneysErrorEnvelopeDtoBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  JsonObject? get data;

  @BuiltValueField(wireName: r'error')
  NativeOfflineJourneysErrorBodyDto get error;

  @BuiltValueField(wireName: r'meta')
  NativeOfflineJourneysErrorMetaDto get meta;

  NativeOfflineJourneysErrorEnvelopeDto._();

  factory NativeOfflineJourneysErrorEnvelopeDto([
    void updates(NativeOfflineJourneysErrorEnvelopeDtoBuilder b),
  ]) = _$NativeOfflineJourneysErrorEnvelopeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(NativeOfflineJourneysErrorEnvelopeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<NativeOfflineJourneysErrorEnvelopeDto> get serializer =>
      _$NativeOfflineJourneysErrorEnvelopeDtoSerializer();
}

class _$NativeOfflineJourneysErrorEnvelopeDtoSerializer
    implements PrimitiveSerializer<NativeOfflineJourneysErrorEnvelopeDto> {
  @override
  final Iterable<Type> types = const [
    NativeOfflineJourneysErrorEnvelopeDto,
    _$NativeOfflineJourneysErrorEnvelopeDto,
  ];

  @override
  final String wireName = r'NativeOfflineJourneysErrorEnvelopeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    NativeOfflineJourneysErrorEnvelopeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'data';
    yield object.data == null
        ? null
        : serializers.serialize(
            object.data,
            specifiedType: const FullType.nullable(JsonObject),
          );
    yield r'error';
    yield serializers.serialize(
      object.error,
      specifiedType: const FullType(NativeOfflineJourneysErrorBodyDto),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(NativeOfflineJourneysErrorMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    NativeOfflineJourneysErrorEnvelopeDto object, {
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
    required NativeOfflineJourneysErrorEnvelopeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.data = valueDes;
          break;
        case r'error':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      NativeOfflineJourneysErrorBodyDto,
                    ),
                  )
                  as NativeOfflineJourneysErrorBodyDto;
          result.error.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      NativeOfflineJourneysErrorMetaDto,
                    ),
                  )
                  as NativeOfflineJourneysErrorMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  NativeOfflineJourneysErrorEnvelopeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = NativeOfflineJourneysErrorEnvelopeDtoBuilder();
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
