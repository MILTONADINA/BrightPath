//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'correct_loss_dto.g.dart';

/// CorrectLossDto
///
/// Properties:
/// * [baseVersion] - Latest loss version the corrector read (STALE_VERSION if moved)
/// * [kind] - Corrected finding
/// * [reason] - Why the finding is corrected
/// * [intentId] - Client intent ID (FR-003); a retry reuses this value
@BuiltValue()
abstract class CorrectLossDto
    implements Built<CorrectLossDto, CorrectLossDtoBuilder> {
  /// Latest loss version the corrector read (STALE_VERSION if moved)
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  /// Corrected finding
  @BuiltValueField(wireName: r'kind')
  CorrectLossDtoKindEnum get kind;
  // enum kindEnum {  lost,  damaged,  };

  /// Why the finding is corrected
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Client intent ID (FR-003); a retry reuses this value
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  CorrectLossDto._();

  factory CorrectLossDto([void updates(CorrectLossDtoBuilder b)]) =
      _$CorrectLossDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CorrectLossDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CorrectLossDto> get serializer =>
      _$CorrectLossDtoSerializer();
}

class _$CorrectLossDtoSerializer
    implements PrimitiveSerializer<CorrectLossDto> {
  @override
  final Iterable<Type> types = const [CorrectLossDto, _$CorrectLossDto];

  @override
  final String wireName = r'CorrectLossDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CorrectLossDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(CorrectLossDtoKindEnum),
    );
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
    CorrectLossDto object, {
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
    required CorrectLossDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(CorrectLossDtoKindEnum),
                  )
                  as CorrectLossDtoKindEnum;
          result.kind = valueDes;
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
  CorrectLossDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CorrectLossDtoBuilder();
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

class CorrectLossDtoKindEnum extends EnumClass {
  /// Corrected finding
  @BuiltValueEnumConst(wireName: r'lost')
  static const CorrectLossDtoKindEnum lost = _$correctLossDtoKindEnum_lost;

  /// Corrected finding
  @BuiltValueEnumConst(wireName: r'damaged')
  static const CorrectLossDtoKindEnum damaged =
      _$correctLossDtoKindEnum_damaged;

  static Serializer<CorrectLossDtoKindEnum> get serializer =>
      _$correctLossDtoKindEnumSerializer;

  const CorrectLossDtoKindEnum._(String name) : super(name);

  static BuiltSet<CorrectLossDtoKindEnum> get values =>
      _$correctLossDtoKindEnumValues;
  static CorrectLossDtoKindEnum valueOf(String name) =>
      _$correctLossDtoKindEnumValueOf(name);
}
