//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'boarding_resolve_reconciliation_dto.g.dart';

/// BoardingResolveReconciliationDto
///
/// Properties:
/// * [resolution] - Resolution from the closed set
/// * [reason] - Why the item is resolved this way. Shown only to holders of the welfare-read capability.
/// * [baseVersion] - The item version the resolver saw (0 when no resolution exists yet); a mismatch is STALE_VERSION
/// * [intentId] - Client intent id: one resolution effect per intent
@BuiltValue()
abstract class BoardingResolveReconciliationDto
    implements
        Built<
          BoardingResolveReconciliationDto,
          BoardingResolveReconciliationDtoBuilder
        > {
  /// Resolution from the closed set
  @BuiltValueField(wireName: r'resolution')
  BoardingResolveReconciliationDtoResolutionEnum get resolution;
  // enum resolutionEnum {  CONFIRMED_PRESENT,  CONFIRMED_ELSEWHERE_BY_PROCEDURE,  ESCALATED_TO_PHYSICAL_PROCEDURE,  };

  /// Why the item is resolved this way. Shown only to holders of the welfare-read capability.
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// The item version the resolver saw (0 when no resolution exists yet); a mismatch is STALE_VERSION
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  /// Client intent id: one resolution effect per intent
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  BoardingResolveReconciliationDto._();

  factory BoardingResolveReconciliationDto([
    void updates(BoardingResolveReconciliationDtoBuilder b),
  ]) = _$BoardingResolveReconciliationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BoardingResolveReconciliationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BoardingResolveReconciliationDto> get serializer =>
      _$BoardingResolveReconciliationDtoSerializer();
}

class _$BoardingResolveReconciliationDtoSerializer
    implements PrimitiveSerializer<BoardingResolveReconciliationDto> {
  @override
  final Iterable<Type> types = const [
    BoardingResolveReconciliationDto,
    _$BoardingResolveReconciliationDto,
  ];

  @override
  final String wireName = r'BoardingResolveReconciliationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BoardingResolveReconciliationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'resolution';
    yield serializers.serialize(
      object.resolution,
      specifiedType: const FullType(
        BoardingResolveReconciliationDtoResolutionEnum,
      ),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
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
    BoardingResolveReconciliationDto object, {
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
    required BoardingResolveReconciliationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'resolution':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      BoardingResolveReconciliationDtoResolutionEnum,
                    ),
                  )
                  as BoardingResolveReconciliationDtoResolutionEnum;
          result.resolution = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
  BoardingResolveReconciliationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BoardingResolveReconciliationDtoBuilder();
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

class BoardingResolveReconciliationDtoResolutionEnum extends EnumClass {
  /// Resolution from the closed set
  @BuiltValueEnumConst(wireName: r'CONFIRMED_PRESENT')
  static const BoardingResolveReconciliationDtoResolutionEnum
  CONFIRMED_PRESENT =
      _$boardingResolveReconciliationDtoResolutionEnum_CONFIRMED_PRESENT;

  /// Resolution from the closed set
  @BuiltValueEnumConst(wireName: r'CONFIRMED_ELSEWHERE_BY_PROCEDURE')
  static const BoardingResolveReconciliationDtoResolutionEnum
  CONFIRMED_ELSEWHERE_BY_PROCEDURE =
      _$boardingResolveReconciliationDtoResolutionEnum_CONFIRMED_ELSEWHERE_BY_PROCEDURE;

  /// Resolution from the closed set
  @BuiltValueEnumConst(wireName: r'ESCALATED_TO_PHYSICAL_PROCEDURE')
  static const BoardingResolveReconciliationDtoResolutionEnum
  ESCALATED_TO_PHYSICAL_PROCEDURE =
      _$boardingResolveReconciliationDtoResolutionEnum_ESCALATED_TO_PHYSICAL_PROCEDURE;

  static Serializer<BoardingResolveReconciliationDtoResolutionEnum>
  get serializer => _$boardingResolveReconciliationDtoResolutionEnumSerializer;

  const BoardingResolveReconciliationDtoResolutionEnum._(String name)
    : super(name);

  static BuiltSet<BoardingResolveReconciliationDtoResolutionEnum> get values =>
      _$boardingResolveReconciliationDtoResolutionEnumValues;
  static BoardingResolveReconciliationDtoResolutionEnum valueOf(String name) =>
      _$boardingResolveReconciliationDtoResolutionEnumValueOf(name);
}
