//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_version_exception_dto.g.dart';

/// TimetableVersionExceptionDto
///
/// Properties:
/// * [intentId]
/// * [slotNoA]
/// * [slotNoB]
/// * [cohortId] - The cohort the two slots overlap on
/// * [reason]
/// * [offeringVersionIds] - Exact offering versions
/// * [accommodationVersion] - Accommodation policy version drafted under
/// * [expiresAt]
@BuiltValue()
abstract class TimetableVersionExceptionDto
    implements
        Built<
          TimetableVersionExceptionDto,
          TimetableVersionExceptionDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'slot_no_a')
  num get slotNoA;

  @BuiltValueField(wireName: r'slot_no_b')
  num get slotNoB;

  /// The cohort the two slots overlap on
  @BuiltValueField(wireName: r'cohort_id')
  String get cohortId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Exact offering versions
  @BuiltValueField(wireName: r'offering_version_ids')
  BuiltList<String> get offeringVersionIds;

  /// Accommodation policy version drafted under
  @BuiltValueField(wireName: r'accommodation_version')
  num get accommodationVersion;

  @BuiltValueField(wireName: r'expires_at')
  String get expiresAt;

  TimetableVersionExceptionDto._();

  factory TimetableVersionExceptionDto([
    void updates(TimetableVersionExceptionDtoBuilder b),
  ]) = _$TimetableVersionExceptionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimetableVersionExceptionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableVersionExceptionDto> get serializer =>
      _$TimetableVersionExceptionDtoSerializer();
}

class _$TimetableVersionExceptionDtoSerializer
    implements PrimitiveSerializer<TimetableVersionExceptionDto> {
  @override
  final Iterable<Type> types = const [
    TimetableVersionExceptionDto,
    _$TimetableVersionExceptionDto,
  ];

  @override
  final String wireName = r'TimetableVersionExceptionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableVersionExceptionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'slot_no_a';
    yield serializers.serialize(
      object.slotNoA,
      specifiedType: const FullType(num),
    );
    yield r'slot_no_b';
    yield serializers.serialize(
      object.slotNoB,
      specifiedType: const FullType(num),
    );
    yield r'cohort_id';
    yield serializers.serialize(
      object.cohortId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'offering_version_ids';
    yield serializers.serialize(
      object.offeringVersionIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'accommodation_version';
    yield serializers.serialize(
      object.accommodationVersion,
      specifiedType: const FullType(num),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TimetableVersionExceptionDto object, {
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
    required TimetableVersionExceptionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'slot_no_a':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.slotNoA = valueDes;
          break;
        case r'slot_no_b':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.slotNoB = valueDes;
          break;
        case r'cohort_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortId = valueDes;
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
        case r'offering_version_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.offeringVersionIds.replace(valueDes);
          break;
        case r'accommodation_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.accommodationVersion = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.expiresAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TimetableVersionExceptionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimetableVersionExceptionDtoBuilder();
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
