//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'disclosure_draft_dto.g.dart';

/// DisclosureDraftDto
///
/// Properties:
/// * [intentId] - Replay key; the same request applies once
/// * [reason]
/// * [evidenceRef]
/// * [provenance]
/// * [minCohort]
/// * [mode]
/// * [effectiveFrom]
/// * [effectiveUntil]
@BuiltValue()
abstract class DisclosureDraftDto
    implements Built<DisclosureDraftDto, DisclosureDraftDtoBuilder> {
  /// Replay key; the same request applies once
  @BuiltValueField(wireName: r'intentId')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'evidenceRef')
  String get evidenceRef;

  @BuiltValueField(wireName: r'provenance')
  String get provenance;

  @BuiltValueField(wireName: r'minCohort')
  num get minCohort;

  @BuiltValueField(wireName: r'mode')
  DisclosureDraftDtoModeEnum get mode;
  // enum modeEnum {  DENY,  };

  @BuiltValueField(wireName: r'effectiveFrom')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effectiveUntil')
  DateTime? get effectiveUntil;

  DisclosureDraftDto._();

  factory DisclosureDraftDto([void updates(DisclosureDraftDtoBuilder b)]) =
      _$DisclosureDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DisclosureDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DisclosureDraftDto> get serializer =>
      _$DisclosureDraftDtoSerializer();
}

class _$DisclosureDraftDtoSerializer
    implements PrimitiveSerializer<DisclosureDraftDto> {
  @override
  final Iterable<Type> types = const [DisclosureDraftDto, _$DisclosureDraftDto];

  @override
  final String wireName = r'DisclosureDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DisclosureDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intentId';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'evidenceRef';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
    yield r'provenance';
    yield serializers.serialize(
      object.provenance,
      specifiedType: const FullType(String),
    );
    yield r'minCohort';
    yield serializers.serialize(
      object.minCohort,
      specifiedType: const FullType(num),
    );
    yield r'mode';
    yield serializers.serialize(
      object.mode,
      specifiedType: const FullType(DisclosureDraftDtoModeEnum),
    );
    yield r'effectiveFrom';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'effectiveUntil';
    yield object.effectiveUntil == null
        ? null
        : serializers.serialize(
            object.effectiveUntil,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    DisclosureDraftDto object, {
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
    required DisclosureDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intentId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'evidenceRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidenceRef = valueDes;
          break;
        case r'provenance':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.provenance = valueDes;
          break;
        case r'minCohort':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.minCohort = valueDes;
          break;
        case r'mode':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DisclosureDraftDtoModeEnum),
          ) as DisclosureDraftDtoModeEnum;
          result.mode = valueDes;
          break;
        case r'effectiveFrom':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effectiveUntil':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.effectiveUntil = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DisclosureDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DisclosureDraftDtoBuilder();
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

class DisclosureDraftDtoModeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DENY')
  static const DisclosureDraftDtoModeEnum DENY =
      _$disclosureDraftDtoModeEnum_DENY;

  static Serializer<DisclosureDraftDtoModeEnum> get serializer =>
      _$disclosureDraftDtoModeEnumSerializer;

  const DisclosureDraftDtoModeEnum._(String name) : super(name);

  static BuiltSet<DisclosureDraftDtoModeEnum> get values =>
      _$disclosureDraftDtoModeEnumValues;
  static DisclosureDraftDtoModeEnum valueOf(String name) =>
      _$disclosureDraftDtoModeEnumValueOf(name);
}
