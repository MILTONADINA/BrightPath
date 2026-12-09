//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/asset_policy_version_record_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/asset_policy_list_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_policy_version_list_dto.g.dart';

/// AssetPolicyVersionListDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class AssetPolicyVersionListDto
    implements
        Built<AssetPolicyVersionListDto, AssetPolicyVersionListDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<AssetPolicyVersionRecordDto> get data;

  @BuiltValueField(wireName: r'meta')
  AssetPolicyListMetaDto get meta;

  AssetPolicyVersionListDto._();

  factory AssetPolicyVersionListDto([
    void updates(AssetPolicyVersionListDtoBuilder b),
  ]) = _$AssetPolicyVersionListDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetPolicyVersionListDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetPolicyVersionListDto> get serializer =>
      _$AssetPolicyVersionListDtoSerializer();
}

class _$AssetPolicyVersionListDtoSerializer
    implements PrimitiveSerializer<AssetPolicyVersionListDto> {
  @override
  final Iterable<Type> types = const [
    AssetPolicyVersionListDto,
    _$AssetPolicyVersionListDto,
  ];

  @override
  final String wireName = r'AssetPolicyVersionListDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetPolicyVersionListDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(AssetPolicyVersionRecordDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(AssetPolicyListMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetPolicyVersionListDto object, {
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
    required AssetPolicyVersionListDtoBuilder result,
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
                      FullType(AssetPolicyVersionRecordDto),
                    ]),
                  )
                  as BuiltList<AssetPolicyVersionRecordDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AssetPolicyListMetaDto),
                  )
                  as AssetPolicyListMetaDto;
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
  AssetPolicyVersionListDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetPolicyVersionListDtoBuilder();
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
