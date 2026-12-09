//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/asset_custody_handover_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_custody_handover_result_dto.g.dart';

/// AssetCustodyHandoverResultDto
///
/// Properties:
/// * [handover]
/// * [replayed] - True when an earlier intent_id was replayed
@BuiltValue()
abstract class AssetCustodyHandoverResultDto
    implements
        Built<
          AssetCustodyHandoverResultDto,
          AssetCustodyHandoverResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'handover')
  AssetCustodyHandoverRowDto get handover;

  /// True when an earlier intent_id was replayed
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  AssetCustodyHandoverResultDto._();

  factory AssetCustodyHandoverResultDto([
    void updates(AssetCustodyHandoverResultDtoBuilder b),
  ]) = _$AssetCustodyHandoverResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetCustodyHandoverResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetCustodyHandoverResultDto> get serializer =>
      _$AssetCustodyHandoverResultDtoSerializer();
}

class _$AssetCustodyHandoverResultDtoSerializer
    implements PrimitiveSerializer<AssetCustodyHandoverResultDto> {
  @override
  final Iterable<Type> types = const [
    AssetCustodyHandoverResultDto,
    _$AssetCustodyHandoverResultDto,
  ];

  @override
  final String wireName = r'AssetCustodyHandoverResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetCustodyHandoverResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'handover';
    yield serializers.serialize(
      object.handover,
      specifiedType: const FullType(AssetCustodyHandoverRowDto),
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
    AssetCustodyHandoverResultDto object, {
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
    required AssetCustodyHandoverResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'handover':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AssetCustodyHandoverRowDto),
                  )
                  as AssetCustodyHandoverRowDto;
          result.handover.replace(valueDes);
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
  AssetCustodyHandoverResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetCustodyHandoverResultDtoBuilder();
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
