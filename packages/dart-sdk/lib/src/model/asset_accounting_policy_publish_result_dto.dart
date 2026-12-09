//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/asset_accounting_policy_version_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_accounting_policy_publish_result_dto.g.dart';

/// AssetAccountingPolicyPublishResultDto
///
/// Properties:
/// * [version]
/// * [replayed] - True when the same intent was replayed
@BuiltValue()
abstract class AssetAccountingPolicyPublishResultDto
    implements
        Built<
          AssetAccountingPolicyPublishResultDto,
          AssetAccountingPolicyPublishResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'version')
  AssetAccountingPolicyVersionViewDto get version;

  /// True when the same intent was replayed
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  AssetAccountingPolicyPublishResultDto._();

  factory AssetAccountingPolicyPublishResultDto([
    void updates(AssetAccountingPolicyPublishResultDtoBuilder b),
  ]) = _$AssetAccountingPolicyPublishResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetAccountingPolicyPublishResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetAccountingPolicyPublishResultDto> get serializer =>
      _$AssetAccountingPolicyPublishResultDtoSerializer();
}

class _$AssetAccountingPolicyPublishResultDtoSerializer
    implements PrimitiveSerializer<AssetAccountingPolicyPublishResultDto> {
  @override
  final Iterable<Type> types = const [
    AssetAccountingPolicyPublishResultDto,
    _$AssetAccountingPolicyPublishResultDto,
  ];

  @override
  final String wireName = r'AssetAccountingPolicyPublishResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetAccountingPolicyPublishResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(AssetAccountingPolicyVersionViewDto),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetAccountingPolicyPublishResultDto object, {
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
    required AssetAccountingPolicyPublishResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetAccountingPolicyVersionViewDto,
                    ),
                  )
                  as AssetAccountingPolicyVersionViewDto;
          result.version.replace(valueDes);
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetAccountingPolicyPublishResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetAccountingPolicyPublishResultDtoBuilder();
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
