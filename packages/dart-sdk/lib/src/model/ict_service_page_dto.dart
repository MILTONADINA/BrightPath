//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/ict_service_record_response_dto.dart';
import 'package:brightpath_api/src/model/ict_service_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ict_service_page_dto.g.dart';

/// IctServicePageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class IctServicePageDto
    implements Built<IctServicePageDto, IctServicePageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<IctServiceRecordResponseDto> get data;

  @BuiltValueField(wireName: r'meta')
  IctServicePageMetaDto get meta;

  IctServicePageDto._();

  factory IctServicePageDto([void updates(IctServicePageDtoBuilder b)]) =
      _$IctServicePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IctServicePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IctServicePageDto> get serializer =>
      _$IctServicePageDtoSerializer();
}

class _$IctServicePageDtoSerializer
    implements PrimitiveSerializer<IctServicePageDto> {
  @override
  final Iterable<Type> types = const [IctServicePageDto, _$IctServicePageDto];

  @override
  final String wireName = r'IctServicePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IctServicePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(IctServiceRecordResponseDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(IctServicePageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IctServicePageDto object, {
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
    required IctServicePageDtoBuilder result,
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
                      FullType(IctServiceRecordResponseDto),
                    ]),
                  )
                  as BuiltList<IctServiceRecordResponseDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(IctServicePageMetaDto),
                  )
                  as IctServicePageMetaDto;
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
  IctServicePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IctServicePageDtoBuilder();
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
