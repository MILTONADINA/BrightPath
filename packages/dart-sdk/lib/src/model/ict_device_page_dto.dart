//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/ict_device_page_meta_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/ict_device_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ict_device_page_dto.g.dart';

/// IctDevicePageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class IctDevicePageDto
    implements Built<IctDevicePageDto, IctDevicePageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<IctDeviceViewDto> get data;

  @BuiltValueField(wireName: r'meta')
  IctDevicePageMetaDto get meta;

  IctDevicePageDto._();

  factory IctDevicePageDto([void updates(IctDevicePageDtoBuilder b)]) =
      _$IctDevicePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IctDevicePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IctDevicePageDto> get serializer =>
      _$IctDevicePageDtoSerializer();
}

class _$IctDevicePageDtoSerializer
    implements PrimitiveSerializer<IctDevicePageDto> {
  @override
  final Iterable<Type> types = const [IctDevicePageDto, _$IctDevicePageDto];

  @override
  final String wireName = r'IctDevicePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IctDevicePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(IctDeviceViewDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(IctDevicePageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IctDevicePageDto object, {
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
    required IctDevicePageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(IctDeviceViewDto),
                    ]),
                  )
                  as BuiltList<IctDeviceViewDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(IctDevicePageMetaDto),
                  )
                  as IctDevicePageMetaDto;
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
  IctDevicePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IctDevicePageDtoBuilder();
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
