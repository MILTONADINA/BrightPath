//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/ict_device_page_meta_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/ict_custody_event_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ict_custody_event_page_dto.g.dart';

/// IctCustodyEventPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class IctCustodyEventPageDto
    implements Built<IctCustodyEventPageDto, IctCustodyEventPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<IctCustodyEventViewDto> get data;

  @BuiltValueField(wireName: r'meta')
  IctDevicePageMetaDto get meta;

  IctCustodyEventPageDto._();

  factory IctCustodyEventPageDto([
    void updates(IctCustodyEventPageDtoBuilder b),
  ]) = _$IctCustodyEventPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IctCustodyEventPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IctCustodyEventPageDto> get serializer =>
      _$IctCustodyEventPageDtoSerializer();
}

class _$IctCustodyEventPageDtoSerializer
    implements PrimitiveSerializer<IctCustodyEventPageDto> {
  @override
  final Iterable<Type> types = const [
    IctCustodyEventPageDto,
    _$IctCustodyEventPageDto,
  ];

  @override
  final String wireName = r'IctCustodyEventPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IctCustodyEventPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(IctCustodyEventViewDto),
      ]),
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
    IctCustodyEventPageDto object, {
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
    required IctCustodyEventPageDtoBuilder result,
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
                      FullType(IctCustodyEventViewDto),
                    ]),
                  )
                  as BuiltList<IctCustodyEventViewDto>;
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
  IctCustodyEventPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IctCustodyEventPageDtoBuilder();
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
