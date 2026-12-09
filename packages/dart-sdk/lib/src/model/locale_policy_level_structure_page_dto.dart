//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/locale_policy_level_structure_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/locale_policy_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_level_structure_page_dto.g.dart';

/// LocalePolicyLevelStructurePageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class LocalePolicyLevelStructurePageDto
    implements
        Built<
          LocalePolicyLevelStructurePageDto,
          LocalePolicyLevelStructurePageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<LocalePolicyLevelStructureDto> get data;

  @BuiltValueField(wireName: r'meta')
  LocalePolicyPageMetaDto get meta;

  LocalePolicyLevelStructurePageDto._();

  factory LocalePolicyLevelStructurePageDto([
    void updates(LocalePolicyLevelStructurePageDtoBuilder b),
  ]) = _$LocalePolicyLevelStructurePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicyLevelStructurePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicyLevelStructurePageDto> get serializer =>
      _$LocalePolicyLevelStructurePageDtoSerializer();
}

class _$LocalePolicyLevelStructurePageDtoSerializer
    implements PrimitiveSerializer<LocalePolicyLevelStructurePageDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicyLevelStructurePageDto,
    _$LocalePolicyLevelStructurePageDto,
  ];

  @override
  final String wireName = r'LocalePolicyLevelStructurePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicyLevelStructurePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(LocalePolicyLevelStructureDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(LocalePolicyPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LocalePolicyLevelStructurePageDto object, {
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
    required LocalePolicyLevelStructurePageDtoBuilder result,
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
                      FullType(LocalePolicyLevelStructureDto),
                    ]),
                  )
                  as BuiltList<LocalePolicyLevelStructureDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(LocalePolicyPageMetaDto),
                  )
                  as LocalePolicyPageMetaDto;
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
  LocalePolicyLevelStructurePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicyLevelStructurePageDtoBuilder();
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
