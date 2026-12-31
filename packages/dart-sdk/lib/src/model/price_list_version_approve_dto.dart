//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'price_list_version_approve_dto.g.dart';

/// PriceListVersionApproveDto
///
/// Properties:
/// * [intentId] - Idempotency key; applied once
/// * [supersedesVersionIds] - version_id of every scheduled version this approval replaces; refused unless exact
@BuiltValue()
abstract class PriceListVersionApproveDto
    implements
        Built<PriceListVersionApproveDto, PriceListVersionApproveDtoBuilder> {
  /// Idempotency key; applied once
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// version_id of every scheduled version this approval replaces; refused unless exact
  @BuiltValueField(wireName: r'supersedes_version_ids')
  BuiltList<String>? get supersedesVersionIds;

  PriceListVersionApproveDto._();

  factory PriceListVersionApproveDto(
          [void updates(PriceListVersionApproveDtoBuilder b)]) =
      _$PriceListVersionApproveDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PriceListVersionApproveDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PriceListVersionApproveDto> get serializer =>
      _$PriceListVersionApproveDtoSerializer();
}

class _$PriceListVersionApproveDtoSerializer
    implements PrimitiveSerializer<PriceListVersionApproveDto> {
  @override
  final Iterable<Type> types = const [
    PriceListVersionApproveDto,
    _$PriceListVersionApproveDto
  ];

  @override
  final String wireName = r'PriceListVersionApproveDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PriceListVersionApproveDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.supersedesVersionIds != null) {
      yield r'supersedes_version_ids';
      yield serializers.serialize(
        object.supersedesVersionIds,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PriceListVersionApproveDto object, {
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
    required PriceListVersionApproveDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'supersedes_version_ids':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.supersedesVersionIds.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PriceListVersionApproveDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PriceListVersionApproveDtoBuilder();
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
