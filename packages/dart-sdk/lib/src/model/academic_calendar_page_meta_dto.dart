//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_calendar_page_meta_dto.g.dart';

/// AcademicCalendarPageMetaDto
///
/// Properties:
/// * [limit]
/// * [hasMore]
@BuiltValue()
abstract class AcademicCalendarPageMetaDto
    implements
        Built<AcademicCalendarPageMetaDto, AcademicCalendarPageMetaDtoBuilder> {
  @BuiltValueField(wireName: r'limit')
  int get limit;

  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  AcademicCalendarPageMetaDto._();

  factory AcademicCalendarPageMetaDto([
    void updates(AcademicCalendarPageMetaDtoBuilder b),
  ]) = _$AcademicCalendarPageMetaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicCalendarPageMetaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicCalendarPageMetaDto> get serializer =>
      _$AcademicCalendarPageMetaDtoSerializer();
}

class _$AcademicCalendarPageMetaDtoSerializer
    implements PrimitiveSerializer<AcademicCalendarPageMetaDto> {
  @override
  final Iterable<Type> types = const [
    AcademicCalendarPageMetaDto,
    _$AcademicCalendarPageMetaDto,
  ];

  @override
  final String wireName = r'AcademicCalendarPageMetaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicCalendarPageMetaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(int),
    );
    yield r'hasMore';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicCalendarPageMetaDto object, {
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
    required AcademicCalendarPageMetaDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'limit':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.limit = valueDes;
          break;
        case r'hasMore':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.hasMore = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicCalendarPageMetaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicCalendarPageMetaDtoBuilder();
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
