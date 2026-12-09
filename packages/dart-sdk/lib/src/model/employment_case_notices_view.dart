//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_case_notices_view.g.dart';

/// EmploymentCaseNoticesView
///
/// Properties:
/// * [confidentiality]
/// * [retaliation]
@BuiltValue()
abstract class EmploymentCaseNoticesView
    implements
        Built<EmploymentCaseNoticesView, EmploymentCaseNoticesViewBuilder> {
  @BuiltValueField(wireName: r'confidentiality')
  String get confidentiality;

  @BuiltValueField(wireName: r'retaliation')
  String get retaliation;

  EmploymentCaseNoticesView._();

  factory EmploymentCaseNoticesView([
    void updates(EmploymentCaseNoticesViewBuilder b),
  ]) = _$EmploymentCaseNoticesView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentCaseNoticesViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentCaseNoticesView> get serializer =>
      _$EmploymentCaseNoticesViewSerializer();
}

class _$EmploymentCaseNoticesViewSerializer
    implements PrimitiveSerializer<EmploymentCaseNoticesView> {
  @override
  final Iterable<Type> types = const [
    EmploymentCaseNoticesView,
    _$EmploymentCaseNoticesView,
  ];

  @override
  final String wireName = r'EmploymentCaseNoticesView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentCaseNoticesView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'confidentiality';
    yield serializers.serialize(
      object.confidentiality,
      specifiedType: const FullType(String),
    );
    yield r'retaliation';
    yield serializers.serialize(
      object.retaliation,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentCaseNoticesView object, {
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
    required EmploymentCaseNoticesViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'confidentiality':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.confidentiality = valueDes;
          break;
        case r'retaliation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.retaliation = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentCaseNoticesView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentCaseNoticesViewBuilder();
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
