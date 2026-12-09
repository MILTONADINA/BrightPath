//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_video_participation_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_video_participation_page_dto.g.dart';

/// LmsVideoParticipationPageDto
///
/// Properties:
/// * [items]
/// * [nextCursor] - Null on the last page.
/// * [attendanceEffect] - Participation evidence never marks attendance (FR-003).
@BuiltValue()
abstract class LmsVideoParticipationPageDto
    implements
        Built<
          LmsVideoParticipationPageDto,
          LmsVideoParticipationPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<LmsVideoParticipationItemDto> get items;

  /// Null on the last page.
  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  /// Participation evidence never marks attendance (FR-003).
  @BuiltValueField(wireName: r'attendance_effect')
  LmsVideoParticipationPageDtoAttendanceEffectEnum get attendanceEffect;
  // enum attendanceEffectEnum {  none,  };

  LmsVideoParticipationPageDto._();

  factory LmsVideoParticipationPageDto([
    void updates(LmsVideoParticipationPageDtoBuilder b),
  ]) = _$LmsVideoParticipationPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsVideoParticipationPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsVideoParticipationPageDto> get serializer =>
      _$LmsVideoParticipationPageDtoSerializer();
}

class _$LmsVideoParticipationPageDtoSerializer
    implements PrimitiveSerializer<LmsVideoParticipationPageDto> {
  @override
  final Iterable<Type> types = const [
    LmsVideoParticipationPageDto,
    _$LmsVideoParticipationPageDto,
  ];

  @override
  final String wireName = r'LmsVideoParticipationPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsVideoParticipationPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsVideoParticipationItemDto),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'attendance_effect';
    yield serializers.serialize(
      object.attendanceEffect,
      specifiedType: const FullType(
        LmsVideoParticipationPageDtoAttendanceEffectEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsVideoParticipationPageDto object, {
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
    required LmsVideoParticipationPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LmsVideoParticipationItemDto),
                    ]),
                  )
                  as BuiltList<LmsVideoParticipationItemDto>;
          result.items.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'attendance_effect':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsVideoParticipationPageDtoAttendanceEffectEnum,
                    ),
                  )
                  as LmsVideoParticipationPageDtoAttendanceEffectEnum;
          result.attendanceEffect = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsVideoParticipationPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsVideoParticipationPageDtoBuilder();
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

class LmsVideoParticipationPageDtoAttendanceEffectEnum extends EnumClass {
  /// Participation evidence never marks attendance (FR-003).
  @BuiltValueEnumConst(wireName: r'none')
  static const LmsVideoParticipationPageDtoAttendanceEffectEnum none =
      _$lmsVideoParticipationPageDtoAttendanceEffectEnum_none;

  static Serializer<LmsVideoParticipationPageDtoAttendanceEffectEnum>
  get serializer =>
      _$lmsVideoParticipationPageDtoAttendanceEffectEnumSerializer;

  const LmsVideoParticipationPageDtoAttendanceEffectEnum._(String name)
    : super(name);

  static BuiltSet<LmsVideoParticipationPageDtoAttendanceEffectEnum>
  get values => _$lmsVideoParticipationPageDtoAttendanceEffectEnumValues;
  static LmsVideoParticipationPageDtoAttendanceEffectEnum valueOf(
    String name,
  ) => _$lmsVideoParticipationPageDtoAttendanceEffectEnumValueOf(name);
}
