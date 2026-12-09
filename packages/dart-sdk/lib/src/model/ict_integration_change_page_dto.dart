//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/ict_integration_change_page_meta_dto.dart';
import 'package:brightpath_api/src/model/ict_integration_change_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ict_integration_change_page_dto.g.dart';

/// IctIntegrationChangePageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class IctIntegrationChangePageDto
    implements
        Built<IctIntegrationChangePageDto, IctIntegrationChangePageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<IctIntegrationChangeResponseDto> get data;

  @BuiltValueField(wireName: r'meta')
  IctIntegrationChangePageMetaDto get meta;

  IctIntegrationChangePageDto._();

  factory IctIntegrationChangePageDto([
    void updates(IctIntegrationChangePageDtoBuilder b),
  ]) = _$IctIntegrationChangePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IctIntegrationChangePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IctIntegrationChangePageDto> get serializer =>
      _$IctIntegrationChangePageDtoSerializer();
}

class _$IctIntegrationChangePageDtoSerializer
    implements PrimitiveSerializer<IctIntegrationChangePageDto> {
  @override
  final Iterable<Type> types = const [
    IctIntegrationChangePageDto,
    _$IctIntegrationChangePageDto,
  ];

  @override
  final String wireName = r'IctIntegrationChangePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IctIntegrationChangePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(IctIntegrationChangeResponseDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(IctIntegrationChangePageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IctIntegrationChangePageDto object, {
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
    required IctIntegrationChangePageDtoBuilder result,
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
                      FullType(IctIntegrationChangeResponseDto),
                    ]),
                  )
                  as BuiltList<IctIntegrationChangeResponseDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      IctIntegrationChangePageMetaDto,
                    ),
                  )
                  as IctIntegrationChangePageMetaDto;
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
  IctIntegrationChangePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IctIntegrationChangePageDtoBuilder();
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
