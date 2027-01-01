//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'current_employment_transition_view.g.dart';

/// CurrentEmploymentTransitionView
///
/// Properties:
/// * [id]
/// * [transitionType]
/// * [effectiveDate]
@BuiltValue()
abstract class CurrentEmploymentTransitionView
    implements
        Built<CurrentEmploymentTransitionView,
            CurrentEmploymentTransitionViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'transition_type')
  String get transitionType;

  @BuiltValueField(wireName: r'effective_date')
  Date get effectiveDate;

  CurrentEmploymentTransitionView._();

  factory CurrentEmploymentTransitionView(
          [void updates(CurrentEmploymentTransitionViewBuilder b)]) =
      _$CurrentEmploymentTransitionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CurrentEmploymentTransitionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CurrentEmploymentTransitionView> get serializer =>
      _$CurrentEmploymentTransitionViewSerializer();
}

class _$CurrentEmploymentTransitionViewSerializer
    implements PrimitiveSerializer<CurrentEmploymentTransitionView> {
  @override
  final Iterable<Type> types = const [
    CurrentEmploymentTransitionView,
    _$CurrentEmploymentTransitionView
  ];

  @override
  final String wireName = r'CurrentEmploymentTransitionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CurrentEmploymentTransitionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'transition_type';
    yield serializers.serialize(
      object.transitionType,
      specifiedType: const FullType(String),
    );
    yield r'effective_date';
    yield serializers.serialize(
      object.effectiveDate,
      specifiedType: const FullType(Date),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CurrentEmploymentTransitionView object, {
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
    required CurrentEmploymentTransitionViewBuilder result,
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
        case r'transition_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.transitionType = valueDes;
          break;
        case r'effective_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Date),
          ) as Date;
          result.effectiveDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CurrentEmploymentTransitionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CurrentEmploymentTransitionViewBuilder();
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
