//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_evidence_file_ref_dto.g.dart';

/// AssetEvidenceFileRefDto
///
/// Properties:
/// * [fileId] - Private file id under the file lifecycle (OWNER-FILE-001); never a URL
@BuiltValue()
abstract class AssetEvidenceFileRefDto
    implements Built<AssetEvidenceFileRefDto, AssetEvidenceFileRefDtoBuilder> {
  /// Private file id under the file lifecycle (OWNER-FILE-001); never a URL
  @BuiltValueField(wireName: r'file_id')
  String get fileId;

  AssetEvidenceFileRefDto._();

  factory AssetEvidenceFileRefDto([
    void updates(AssetEvidenceFileRefDtoBuilder b),
  ]) = _$AssetEvidenceFileRefDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetEvidenceFileRefDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetEvidenceFileRefDto> get serializer =>
      _$AssetEvidenceFileRefDtoSerializer();
}

class _$AssetEvidenceFileRefDtoSerializer
    implements PrimitiveSerializer<AssetEvidenceFileRefDto> {
  @override
  final Iterable<Type> types = const [
    AssetEvidenceFileRefDto,
    _$AssetEvidenceFileRefDto,
  ];

  @override
  final String wireName = r'AssetEvidenceFileRefDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetEvidenceFileRefDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'file_id';
    yield serializers.serialize(
      object.fileId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetEvidenceFileRefDto object, {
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
    required AssetEvidenceFileRefDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'file_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fileId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetEvidenceFileRefDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetEvidenceFileRefDtoBuilder();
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
