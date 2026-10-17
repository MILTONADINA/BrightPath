//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'manual_entry_dto.g.dart';

/// ManualEntryDto
///
/// Properties:
/// * [staffId] - Employee; defaults to the caller
/// * [observedAt] - When the event happened (ISO 8601 instant)
/// * [uncertaintySeconds] - How uncertain the time is, in whole seconds
/// * [correctsId] - Earlier entry this one corrects
/// * [note]
/// * [intentId] - Client-generated intent id: a retry of the same intent returns the committed result
@BuiltValue()
abstract class ManualEntryDto
    implements Built<ManualEntryDto, ManualEntryDtoBuilder> {
  /// Employee; defaults to the caller
  @BuiltValueField(wireName: r'staff_id')
  String? get staffId;

  /// When the event happened (ISO 8601 instant)
  @BuiltValueField(wireName: r'observed_at')
  String get observedAt;

  /// How uncertain the time is, in whole seconds
  @BuiltValueField(wireName: r'uncertainty_seconds')
  num get uncertaintySeconds;

  /// Earlier entry this one corrects
  @BuiltValueField(wireName: r'corrects_id')
  String? get correctsId;

  @BuiltValueField(wireName: r'note')
  String? get note;

  /// Client-generated intent id: a retry of the same intent returns the committed result
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  ManualEntryDto._();

  factory ManualEntryDto([void updates(ManualEntryDtoBuilder b)]) =
      _$ManualEntryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ManualEntryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ManualEntryDto> get serializer =>
      _$ManualEntryDtoSerializer();
}

class _$ManualEntryDtoSerializer
    implements PrimitiveSerializer<ManualEntryDto> {
  @override
  final Iterable<Type> types = const [ManualEntryDto, _$ManualEntryDto];

  @override
  final String wireName = r'ManualEntryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ManualEntryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.staffId != null) {
      yield r'staff_id';
      yield serializers.serialize(
        object.staffId,
        specifiedType: const FullType(String),
      );
    }
    yield r'observed_at';
    yield serializers.serialize(
      object.observedAt,
      specifiedType: const FullType(String),
    );
    yield r'uncertainty_seconds';
    yield serializers.serialize(
      object.uncertaintySeconds,
      specifiedType: const FullType(num),
    );
    if (object.correctsId != null) {
      yield r'corrects_id';
      yield serializers.serialize(
        object.correctsId,
        specifiedType: const FullType(String),
      );
    }
    if (object.note != null) {
      yield r'note';
      yield serializers.serialize(
        object.note,
        specifiedType: const FullType(String),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ManualEntryDto object, {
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
    required ManualEntryDtoBuilder result,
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
        case r'observed_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.observedAt = valueDes;
          break;
        case r'uncertainty_seconds':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.uncertaintySeconds = valueDes;
          break;
        case r'corrects_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.correctsId = valueDes;
          break;
        case r'note':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.note = valueDes;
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
  ManualEntryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ManualEntryDtoBuilder();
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
