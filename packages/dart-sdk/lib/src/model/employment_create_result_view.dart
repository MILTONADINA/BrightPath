//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/employment_record_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_create_result_view.g.dart';

/// EmploymentCreateResultView
///
/// Properties:
/// * [employment]
/// * [accessGranted] - Always false
@BuiltValue()
abstract class EmploymentCreateResultView
    implements
        Built<EmploymentCreateResultView, EmploymentCreateResultViewBuilder> {
  @BuiltValueField(wireName: r'employment')
  EmploymentRecordView get employment;

  /// Always false
  @BuiltValueField(wireName: r'access_granted')
  bool get accessGranted;

  EmploymentCreateResultView._();

  factory EmploymentCreateResultView([
    void updates(EmploymentCreateResultViewBuilder b),
  ]) = _$EmploymentCreateResultView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentCreateResultViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentCreateResultView> get serializer =>
      _$EmploymentCreateResultViewSerializer();
}

class _$EmploymentCreateResultViewSerializer
    implements PrimitiveSerializer<EmploymentCreateResultView> {
  @override
  final Iterable<Type> types = const [
    EmploymentCreateResultView,
    _$EmploymentCreateResultView,
  ];

  @override
  final String wireName = r'EmploymentCreateResultView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentCreateResultView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'employment';
    yield serializers.serialize(
      object.employment,
      specifiedType: const FullType(EmploymentRecordView),
    );
    yield r'access_granted';
    yield serializers.serialize(
      object.accessGranted,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentCreateResultView object, {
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
    required EmploymentCreateResultViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'employment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(EmploymentRecordView),
                  )
                  as EmploymentRecordView;
          result.employment.replace(valueDes);
          break;
        case r'access_granted':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.accessGranted = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentCreateResultView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentCreateResultViewBuilder();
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
