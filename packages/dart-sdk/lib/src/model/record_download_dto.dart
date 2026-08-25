//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_download_dto.g.dart';

/// RecordDownloadDto
///
/// Properties:
/// * [deviceInfo]
@BuiltValue()
abstract class RecordDownloadDto
    implements Built<RecordDownloadDto, RecordDownloadDtoBuilder> {
  @BuiltValueField(wireName: r'device_info')
  JsonObject? get deviceInfo;

  RecordDownloadDto._();

  factory RecordDownloadDto([void updates(RecordDownloadDtoBuilder b)]) =
      _$RecordDownloadDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordDownloadDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordDownloadDto> get serializer =>
      _$RecordDownloadDtoSerializer();
}

class _$RecordDownloadDtoSerializer
    implements PrimitiveSerializer<RecordDownloadDto> {
  @override
  final Iterable<Type> types = const [RecordDownloadDto, _$RecordDownloadDto];

  @override
  final String wireName = r'RecordDownloadDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordDownloadDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.deviceInfo != null) {
      yield r'device_info';
      yield serializers.serialize(
        object.deviceInfo,
        specifiedType: const FullType(JsonObject),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordDownloadDto object, {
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
    required RecordDownloadDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'device_info':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.deviceInfo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordDownloadDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordDownloadDtoBuilder();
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
