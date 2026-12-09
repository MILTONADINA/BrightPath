//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/asset_ownership_request_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_ownership_request_result_dto.g.dart';

/// AssetOwnershipRequestResultDto
///
/// Properties:
/// * [request]
/// * [replayed] - True when an earlier intent_id was replayed
@BuiltValue()
abstract class AssetOwnershipRequestResultDto
    implements
        Built<
          AssetOwnershipRequestResultDto,
          AssetOwnershipRequestResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'request')
  AssetOwnershipRequestRowDto get request;

  /// True when an earlier intent_id was replayed
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  AssetOwnershipRequestResultDto._();

  factory AssetOwnershipRequestResultDto([
    void updates(AssetOwnershipRequestResultDtoBuilder b),
  ]) = _$AssetOwnershipRequestResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetOwnershipRequestResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetOwnershipRequestResultDto> get serializer =>
      _$AssetOwnershipRequestResultDtoSerializer();
}

class _$AssetOwnershipRequestResultDtoSerializer
    implements PrimitiveSerializer<AssetOwnershipRequestResultDto> {
  @override
  final Iterable<Type> types = const [
    AssetOwnershipRequestResultDto,
    _$AssetOwnershipRequestResultDto,
  ];

  @override
  final String wireName = r'AssetOwnershipRequestResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetOwnershipRequestResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'request';
    yield serializers.serialize(
      object.request,
      specifiedType: const FullType(AssetOwnershipRequestRowDto),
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
    AssetOwnershipRequestResultDto object, {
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
    required AssetOwnershipRequestResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'request':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AssetOwnershipRequestRowDto),
                  )
                  as AssetOwnershipRequestRowDto;
          result.request.replace(valueDes);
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
  AssetOwnershipRequestResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetOwnershipRequestResultDtoBuilder();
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
