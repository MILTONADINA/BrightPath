//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'check_conflict_dto.g.dart';

/// CheckConflictDto
///
/// Properties:
/// * [classSectionId] - Class section ID
/// * [teacherId] - Teacher ID
/// * [dayOfWeek] - Day of week
/// * [startTime] - Start time (HH:MM)
/// * [endTime] - End time (HH:MM)
/// * [excludeEntryId] - Exclude this entry from conflict check (for updates)
@BuiltValue()
abstract class CheckConflictDto
    implements Built<CheckConflictDto, CheckConflictDtoBuilder> {
  /// Class section ID
  @BuiltValueField(wireName: r'classSectionId')
  String? get classSectionId;

  /// Teacher ID
  @BuiltValueField(wireName: r'teacherId')
  String? get teacherId;

  /// Day of week
  @BuiltValueField(wireName: r'dayOfWeek')
  String get dayOfWeek;

  /// Start time (HH:MM)
  @BuiltValueField(wireName: r'startTime')
  String get startTime;

  /// End time (HH:MM)
  @BuiltValueField(wireName: r'endTime')
  String get endTime;

  /// Exclude this entry from conflict check (for updates)
  @BuiltValueField(wireName: r'excludeEntryId')
  String? get excludeEntryId;

  CheckConflictDto._();

  factory CheckConflictDto([void updates(CheckConflictDtoBuilder b)]) =
      _$CheckConflictDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CheckConflictDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CheckConflictDto> get serializer =>
      _$CheckConflictDtoSerializer();
}

class _$CheckConflictDtoSerializer
    implements PrimitiveSerializer<CheckConflictDto> {
  @override
  final Iterable<Type> types = const [CheckConflictDto, _$CheckConflictDto];

  @override
  final String wireName = r'CheckConflictDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CheckConflictDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.classSectionId != null) {
      yield r'classSectionId';
      yield serializers.serialize(
        object.classSectionId,
        specifiedType: const FullType(String),
      );
    }
    if (object.teacherId != null) {
      yield r'teacherId';
      yield serializers.serialize(
        object.teacherId,
        specifiedType: const FullType(String),
      );
    }
    yield r'dayOfWeek';
    yield serializers.serialize(
      object.dayOfWeek,
      specifiedType: const FullType(String),
    );
    yield r'startTime';
    yield serializers.serialize(
      object.startTime,
      specifiedType: const FullType(String),
    );
    yield r'endTime';
    yield serializers.serialize(
      object.endTime,
      specifiedType: const FullType(String),
    );
    if (object.excludeEntryId != null) {
      yield r'excludeEntryId';
      yield serializers.serialize(
        object.excludeEntryId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CheckConflictDto object, {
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
    required CheckConflictDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'classSectionId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classSectionId = valueDes;
          break;
        case r'teacherId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.teacherId = valueDes;
          break;
        case r'dayOfWeek':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dayOfWeek = valueDes;
          break;
        case r'startTime':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.startTime = valueDes;
          break;
        case r'endTime':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.endTime = valueDes;
          break;
        case r'excludeEntryId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.excludeEntryId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CheckConflictDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CheckConflictDtoBuilder();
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
