//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/asset_policy_version_record_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_policy_version_result_dto.g.dart';

/// AssetPolicyVersionResultDto
///
/// Properties:
/// * [version]
/// * [replayed] - True when an earlier intent_id was replayed
@BuiltValue()
abstract class AssetPolicyVersionResultDto
    implements
        Built<AssetPolicyVersionResultDto, AssetPolicyVersionResultDtoBuilder> {
  @BuiltValueField(wireName: r'version')
  AssetPolicyVersionRecordDto get version;

  /// True when an earlier intent_id was replayed
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  AssetPolicyVersionResultDto._();

  factory AssetPolicyVersionResultDto([
    void updates(AssetPolicyVersionResultDtoBuilder b),
  ]) = _$AssetPolicyVersionResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetPolicyVersionResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetPolicyVersionResultDto> get serializer =>
      _$AssetPolicyVersionResultDtoSerializer();
}

class _$AssetPolicyVersionResultDtoSerializer
    implements PrimitiveSerializer<AssetPolicyVersionResultDto> {
  @override
  final Iterable<Type> types = const [
    AssetPolicyVersionResultDto,
    _$AssetPolicyVersionResultDto,
  ];

  @override
  final String wireName = r'AssetPolicyVersionResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetPolicyVersionResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(AssetPolicyVersionRecordDto),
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
    AssetPolicyVersionResultDto object, {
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
    required AssetPolicyVersionResultDtoBuilder result,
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
                    specifiedType: const FullType(AssetPolicyVersionRecordDto),
                  )
                  as AssetPolicyVersionRecordDto;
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
  AssetPolicyVersionResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetPolicyVersionResultDtoBuilder();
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
