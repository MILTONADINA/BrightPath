//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_calendar_publish_dto.g.dart';

/// RecordBoundaryCalendarPublishDto
///
/// Properties:
/// * [intentId] - Client intent; a replay returns the same version
/// * [supersedesVersionId] - The published version the editor reviewed and is superseding. Omit only when the year has no published calendar; a mismatch is a stale edit (409).
@BuiltValue()
abstract class RecordBoundaryCalendarPublishDto
    implements
        Built<
          RecordBoundaryCalendarPublishDto,
          RecordBoundaryCalendarPublishDtoBuilder
        > {
  /// Client intent; a replay returns the same version
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The published version the editor reviewed and is superseding. Omit only when the year has no published calendar; a mismatch is a stale edit (409).
  @BuiltValueField(wireName: r'supersedes_version_id')
  String? get supersedesVersionId;

  RecordBoundaryCalendarPublishDto._();

  factory RecordBoundaryCalendarPublishDto([
    void updates(RecordBoundaryCalendarPublishDtoBuilder b),
  ]) = _$RecordBoundaryCalendarPublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryCalendarPublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryCalendarPublishDto> get serializer =>
      _$RecordBoundaryCalendarPublishDtoSerializer();
}

class _$RecordBoundaryCalendarPublishDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryCalendarPublishDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryCalendarPublishDto,
    _$RecordBoundaryCalendarPublishDto,
  ];

  @override
  final String wireName = r'RecordBoundaryCalendarPublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryCalendarPublishDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.supersedesVersionId != null) {
      yield r'supersedes_version_id';
      yield serializers.serialize(
        object.supersedesVersionId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundaryCalendarPublishDto object, {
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
    required RecordBoundaryCalendarPublishDtoBuilder result,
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
        case r'supersedes_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.supersedesVersionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundaryCalendarPublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryCalendarPublishDtoBuilder();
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
