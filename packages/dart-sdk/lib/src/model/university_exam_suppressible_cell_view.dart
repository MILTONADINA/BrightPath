//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_suppressible_cell_view.g.dart';

/// UniversityExamSuppressibleCellView
///
/// Properties:
/// * [value]
/// * [suppressed]
@BuiltValue()
abstract class UniversityExamSuppressibleCellView
    implements
        Built<
          UniversityExamSuppressibleCellView,
          UniversityExamSuppressibleCellViewBuilder
        > {
  @BuiltValueField(wireName: r'value')
  int? get value;

  @BuiltValueField(wireName: r'suppressed')
  bool get suppressed;

  UniversityExamSuppressibleCellView._();

  factory UniversityExamSuppressibleCellView([
    void updates(UniversityExamSuppressibleCellViewBuilder b),
  ]) = _$UniversityExamSuppressibleCellView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamSuppressibleCellViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamSuppressibleCellView> get serializer =>
      _$UniversityExamSuppressibleCellViewSerializer();
}

class _$UniversityExamSuppressibleCellViewSerializer
    implements PrimitiveSerializer<UniversityExamSuppressibleCellView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamSuppressibleCellView,
    _$UniversityExamSuppressibleCellView,
  ];

  @override
  final String wireName = r'UniversityExamSuppressibleCellView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamSuppressibleCellView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'value';
    yield object.value == null
        ? null
        : serializers.serialize(
            object.value,
            specifiedType: const FullType.nullable(int),
          );
    yield r'suppressed';
    yield serializers.serialize(
      object.suppressed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityExamSuppressibleCellView object, {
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
    required UniversityExamSuppressibleCellViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'value':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.value = valueDes;
          break;
        case r'suppressed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.suppressed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityExamSuppressibleCellView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamSuppressibleCellViewBuilder();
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
