//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/shift_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'schedule_draft_dto.g.dart';

/// ScheduleDraftDto
///
/// Properties:
/// * [staffId]
/// * [expectedVersion] - Latest schedule version the caller saw (0 if none)
/// * [effectiveFrom] - First effective day
/// * [shifts]
/// * [intentId] - Client-generated intent id: a retry of the same intent returns the committed result
@BuiltValue()
abstract class ScheduleDraftDto
    implements Built<ScheduleDraftDto, ScheduleDraftDtoBuilder> {
  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  /// Latest schedule version the caller saw (0 if none)
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  /// First effective day
  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  @BuiltValueField(wireName: r'shifts')
  BuiltList<ShiftDto> get shifts;

  /// Client-generated intent id: a retry of the same intent returns the committed result
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  ScheduleDraftDto._();

  factory ScheduleDraftDto([void updates(ScheduleDraftDtoBuilder b)]) =
      _$ScheduleDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ScheduleDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ScheduleDraftDto> get serializer =>
      _$ScheduleDraftDtoSerializer();
}

class _$ScheduleDraftDtoSerializer
    implements PrimitiveSerializer<ScheduleDraftDto> {
  @override
  final Iterable<Type> types = const [ScheduleDraftDto, _$ScheduleDraftDto];

  @override
  final String wireName = r'ScheduleDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ScheduleDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    yield r'shifts';
    yield serializers.serialize(
      object.shifts,
      specifiedType: const FullType(BuiltList, [FullType(ShiftDto)]),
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
    ScheduleDraftDto object, {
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
    required ScheduleDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'staff_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.staffId = valueDes;
          break;
        case r'expected_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.expectedVersion = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.effectiveFrom = valueDes;
          break;
        case r'shifts':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(ShiftDto)]),
          ) as BuiltList<ShiftDto>;
          result.shifts.replace(valueDes);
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
  ScheduleDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ScheduleDraftDtoBuilder();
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
