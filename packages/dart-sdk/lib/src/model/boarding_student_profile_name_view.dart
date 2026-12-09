//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'boarding_student_profile_name_view.g.dart';

/// BoardingStudentProfileNameView
///
/// Properties:
/// * [fullName]
@BuiltValue()
abstract class BoardingStudentProfileNameView
    implements
        Built<
          BoardingStudentProfileNameView,
          BoardingStudentProfileNameViewBuilder
        > {
  @BuiltValueField(wireName: r'full_name')
  String? get fullName;

  BoardingStudentProfileNameView._();

  factory BoardingStudentProfileNameView([
    void updates(BoardingStudentProfileNameViewBuilder b),
  ]) = _$BoardingStudentProfileNameView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BoardingStudentProfileNameViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BoardingStudentProfileNameView> get serializer =>
      _$BoardingStudentProfileNameViewSerializer();
}

class _$BoardingStudentProfileNameViewSerializer
    implements PrimitiveSerializer<BoardingStudentProfileNameView> {
  @override
  final Iterable<Type> types = const [
    BoardingStudentProfileNameView,
    _$BoardingStudentProfileNameView,
  ];

  @override
  final String wireName = r'BoardingStudentProfileNameView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BoardingStudentProfileNameView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'full_name';
    yield object.fullName == null
        ? null
        : serializers.serialize(
            object.fullName,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    BoardingStudentProfileNameView object, {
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
    required BoardingStudentProfileNameViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'full_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.fullName = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BoardingStudentProfileNameView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BoardingStudentProfileNameViewBuilder();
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
