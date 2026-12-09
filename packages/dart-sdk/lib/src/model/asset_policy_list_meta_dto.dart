//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_policy_list_meta_dto.g.dart';

/// AssetPolicyListMetaDto
///
/// Properties:
/// * [limit]
/// * [hasMore]
/// * [nextAfterVersion] - Pass as afterVersion for the next page; null on the last page
@BuiltValue()
abstract class AssetPolicyListMetaDto
    implements Built<AssetPolicyListMetaDto, AssetPolicyListMetaDtoBuilder> {
  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  /// Pass as afterVersion for the next page; null on the last page
  @BuiltValueField(wireName: r'nextAfterVersion')
  num? get nextAfterVersion;

  AssetPolicyListMetaDto._();

  factory AssetPolicyListMetaDto([
    void updates(AssetPolicyListMetaDtoBuilder b),
  ]) = _$AssetPolicyListMetaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetPolicyListMetaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetPolicyListMetaDto> get serializer =>
      _$AssetPolicyListMetaDtoSerializer();
}

class _$AssetPolicyListMetaDtoSerializer
    implements PrimitiveSerializer<AssetPolicyListMetaDto> {
  @override
  final Iterable<Type> types = const [
    AssetPolicyListMetaDto,
    _$AssetPolicyListMetaDto,
  ];

  @override
  final String wireName = r'AssetPolicyListMetaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetPolicyListMetaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(num),
    );
    yield r'hasMore';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
    yield r'nextAfterVersion';
    yield object.nextAfterVersion == null
        ? null
        : serializers.serialize(
            object.nextAfterVersion,
            specifiedType: const FullType.nullable(num),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetPolicyListMetaDto object, {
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
    required AssetPolicyListMetaDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'limit':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.limit = valueDes;
          break;
        case r'hasMore':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.hasMore = valueDes;
          break;
        case r'nextAfterVersion':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.nextAfterVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetPolicyListMetaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetPolicyListMetaDtoBuilder();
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
