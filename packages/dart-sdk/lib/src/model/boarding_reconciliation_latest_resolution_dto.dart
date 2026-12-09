//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'boarding_reconciliation_latest_resolution_dto.g.dart';

/// BoardingReconciliationLatestResolutionDto
///
/// Properties:
/// * [resolution]
/// * [version]
/// * [resolvedBy]
/// * [resolvedAt]
/// * [reason] - Free-text reason; null unless the caller holds WELFARE_READ for the dormitory
@BuiltValue()
abstract class BoardingReconciliationLatestResolutionDto
    implements
        Built<
          BoardingReconciliationLatestResolutionDto,
          BoardingReconciliationLatestResolutionDtoBuilder
        > {
  @BuiltValueField(wireName: r'resolution')
  BoardingReconciliationLatestResolutionDtoResolutionEnum get resolution;
  // enum resolutionEnum {  CONFIRMED_PRESENT,  CONFIRMED_ELSEWHERE_BY_PROCEDURE,  ESCALATED_TO_PHYSICAL_PROCEDURE,  };

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'resolved_by')
  String get resolvedBy;

  @BuiltValueField(wireName: r'resolved_at')
  DateTime get resolvedAt;

  /// Free-text reason; null unless the caller holds WELFARE_READ for the dormitory
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  BoardingReconciliationLatestResolutionDto._();

  factory BoardingReconciliationLatestResolutionDto([
    void updates(BoardingReconciliationLatestResolutionDtoBuilder b),
  ]) = _$BoardingReconciliationLatestResolutionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BoardingReconciliationLatestResolutionDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BoardingReconciliationLatestResolutionDto> get serializer =>
      _$BoardingReconciliationLatestResolutionDtoSerializer();
}

class _$BoardingReconciliationLatestResolutionDtoSerializer
    implements PrimitiveSerializer<BoardingReconciliationLatestResolutionDto> {
  @override
  final Iterable<Type> types = const [
    BoardingReconciliationLatestResolutionDto,
    _$BoardingReconciliationLatestResolutionDto,
  ];

  @override
  final String wireName = r'BoardingReconciliationLatestResolutionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BoardingReconciliationLatestResolutionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'resolution';
    yield serializers.serialize(
      object.resolution,
      specifiedType: const FullType(
        BoardingReconciliationLatestResolutionDtoResolutionEnum,
      ),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'resolved_by';
    yield serializers.serialize(
      object.resolvedBy,
      specifiedType: const FullType(String),
    );
    yield r'resolved_at';
    yield serializers.serialize(
      object.resolvedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'reason';
    yield object.reason == null
        ? null
        : serializers.serialize(
            object.reason,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    BoardingReconciliationLatestResolutionDto object, {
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
    required BoardingReconciliationLatestResolutionDtoBuilder result,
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
                      BoardingReconciliationLatestResolutionDtoResolutionEnum,
                    ),
                  )
                  as BoardingReconciliationLatestResolutionDtoResolutionEnum;
          result.resolution = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'resolved_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.resolvedBy = valueDes;
          break;
        case r'resolved_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.resolvedAt = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BoardingReconciliationLatestResolutionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BoardingReconciliationLatestResolutionDtoBuilder();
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

class BoardingReconciliationLatestResolutionDtoResolutionEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'CONFIRMED_PRESENT')
  static const BoardingReconciliationLatestResolutionDtoResolutionEnum
  CONFIRMED_PRESENT =
      _$boardingReconciliationLatestResolutionDtoResolutionEnum_CONFIRMED_PRESENT;
  @BuiltValueEnumConst(wireName: r'CONFIRMED_ELSEWHERE_BY_PROCEDURE')
  static const BoardingReconciliationLatestResolutionDtoResolutionEnum
  CONFIRMED_ELSEWHERE_BY_PROCEDURE =
      _$boardingReconciliationLatestResolutionDtoResolutionEnum_CONFIRMED_ELSEWHERE_BY_PROCEDURE;
  @BuiltValueEnumConst(wireName: r'ESCALATED_TO_PHYSICAL_PROCEDURE')
  static const BoardingReconciliationLatestResolutionDtoResolutionEnum
  ESCALATED_TO_PHYSICAL_PROCEDURE =
      _$boardingReconciliationLatestResolutionDtoResolutionEnum_ESCALATED_TO_PHYSICAL_PROCEDURE;

  static Serializer<BoardingReconciliationLatestResolutionDtoResolutionEnum>
  get serializer =>
      _$boardingReconciliationLatestResolutionDtoResolutionEnumSerializer;

  const BoardingReconciliationLatestResolutionDtoResolutionEnum._(String name)
    : super(name);

  static BuiltSet<BoardingReconciliationLatestResolutionDtoResolutionEnum>
  get values => _$boardingReconciliationLatestResolutionDtoResolutionEnumValues;
  static BoardingReconciliationLatestResolutionDtoResolutionEnum valueOf(
    String name,
  ) => _$boardingReconciliationLatestResolutionDtoResolutionEnumValueOf(name);
}
