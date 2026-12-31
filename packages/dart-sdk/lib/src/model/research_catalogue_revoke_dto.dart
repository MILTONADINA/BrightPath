//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'research_catalogue_revoke_dto.g.dart';

/// ResearchCatalogueRevokeDto
///
/// Properties:
/// * [reason]
/// * [intentId]
@BuiltValue()
abstract class ResearchCatalogueRevokeDto
    implements
        Built<ResearchCatalogueRevokeDto, ResearchCatalogueRevokeDtoBuilder> {
  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  ResearchCatalogueRevokeDto._();

  factory ResearchCatalogueRevokeDto(
          [void updates(ResearchCatalogueRevokeDtoBuilder b)]) =
      _$ResearchCatalogueRevokeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResearchCatalogueRevokeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResearchCatalogueRevokeDto> get serializer =>
      _$ResearchCatalogueRevokeDtoSerializer();
}

class _$ResearchCatalogueRevokeDtoSerializer
    implements PrimitiveSerializer<ResearchCatalogueRevokeDto> {
  @override
  final Iterable<Type> types = const [
    ResearchCatalogueRevokeDto,
    _$ResearchCatalogueRevokeDto
  ];

  @override
  final String wireName = r'ResearchCatalogueRevokeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResearchCatalogueRevokeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ResearchCatalogueRevokeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required ResearchCatalogueRevokeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ResearchCatalogueRevokeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResearchCatalogueRevokeDtoBuilder();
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
