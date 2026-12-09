//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_version_view_labels_dto.g.dart';

/// TimetableVersionViewLabelsDto
///
/// Properties:
/// * [dstTransitionDates]
@BuiltValue()
abstract class TimetableVersionViewLabelsDto
    implements
        Built<
          TimetableVersionViewLabelsDto,
          TimetableVersionViewLabelsDtoBuilder
        > {
  @BuiltValueField(wireName: r'dst_transition_dates')
  BuiltList<String> get dstTransitionDates;

  TimetableVersionViewLabelsDto._();

  factory TimetableVersionViewLabelsDto([
    void updates(TimetableVersionViewLabelsDtoBuilder b),
  ]) = _$TimetableVersionViewLabelsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimetableVersionViewLabelsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableVersionViewLabelsDto> get serializer =>
      _$TimetableVersionViewLabelsDtoSerializer();
}

class _$TimetableVersionViewLabelsDtoSerializer
    implements PrimitiveSerializer<TimetableVersionViewLabelsDto> {
  @override
  final Iterable<Type> types = const [
    TimetableVersionViewLabelsDto,
    _$TimetableVersionViewLabelsDto,
  ];

  @override
  final String wireName = r'TimetableVersionViewLabelsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableVersionViewLabelsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'dst_transition_dates';
    yield serializers.serialize(
      object.dstTransitionDates,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TimetableVersionViewLabelsDto object, {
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
    required TimetableVersionViewLabelsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'dst_transition_dates':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.dstTransitionDates.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TimetableVersionViewLabelsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimetableVersionViewLabelsDtoBuilder();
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
