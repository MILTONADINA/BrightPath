//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_exit_subject_view.g.dart';

/// EmploymentExitSubjectView
///
/// Properties:
/// * [id]
/// * [staffNumber]
/// * [fullName]
@BuiltValue()
abstract class EmploymentExitSubjectView
    implements
        Built<EmploymentExitSubjectView, EmploymentExitSubjectViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'staff_number')
  String get staffNumber;

  @BuiltValueField(wireName: r'full_name')
  String get fullName;

  EmploymentExitSubjectView._();

  factory EmploymentExitSubjectView(
          [void updates(EmploymentExitSubjectViewBuilder b)]) =
      _$EmploymentExitSubjectView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentExitSubjectViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentExitSubjectView> get serializer =>
      _$EmploymentExitSubjectViewSerializer();
}

class _$EmploymentExitSubjectViewSerializer
    implements PrimitiveSerializer<EmploymentExitSubjectView> {
  @override
  final Iterable<Type> types = const [
    EmploymentExitSubjectView,
    _$EmploymentExitSubjectView
  ];

  @override
  final String wireName = r'EmploymentExitSubjectView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentExitSubjectView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'staff_number';
    yield serializers.serialize(
      object.staffNumber,
      specifiedType: const FullType(String),
    );
    yield r'full_name';
    yield serializers.serialize(
      object.fullName,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentExitSubjectView object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required EmploymentExitSubjectViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'staff_number':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.staffNumber = valueDes;
          break;
        case r'full_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
  EmploymentExitSubjectView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentExitSubjectViewBuilder();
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
