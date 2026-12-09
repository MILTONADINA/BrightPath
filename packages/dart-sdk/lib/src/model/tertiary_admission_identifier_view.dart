//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_admission_identifier_view.g.dart';

/// TertiaryAdmissionIdentifierView
///
/// Properties:
/// * [enrolmentId]
/// * [formatVersion]
/// * [admissionNumber]
/// * [replayed]
@BuiltValue()
abstract class TertiaryAdmissionIdentifierView
    implements
        Built<
          TertiaryAdmissionIdentifierView,
          TertiaryAdmissionIdentifierViewBuilder
        > {
  @BuiltValueField(wireName: r'enrolment_id')
  String get enrolmentId;

  @BuiltValueField(wireName: r'format_version')
  String get formatVersion;

  @BuiltValueField(wireName: r'admission_number')
  String get admissionNumber;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  TertiaryAdmissionIdentifierView._();

  factory TertiaryAdmissionIdentifierView([
    void updates(TertiaryAdmissionIdentifierViewBuilder b),
  ]) = _$TertiaryAdmissionIdentifierView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAdmissionIdentifierViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAdmissionIdentifierView> get serializer =>
      _$TertiaryAdmissionIdentifierViewSerializer();
}

class _$TertiaryAdmissionIdentifierViewSerializer
    implements PrimitiveSerializer<TertiaryAdmissionIdentifierView> {
  @override
  final Iterable<Type> types = const [
    TertiaryAdmissionIdentifierView,
    _$TertiaryAdmissionIdentifierView,
  ];

  @override
  final String wireName = r'TertiaryAdmissionIdentifierView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAdmissionIdentifierView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'enrolment_id';
    yield serializers.serialize(
      object.enrolmentId,
      specifiedType: const FullType(String),
    );
    yield r'format_version';
    yield serializers.serialize(
      object.formatVersion,
      specifiedType: const FullType(String),
    );
    yield r'admission_number';
    yield serializers.serialize(
      object.admissionNumber,
      specifiedType: const FullType(String),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAdmissionIdentifierView object, {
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
    required TertiaryAdmissionIdentifierViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'enrolment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.enrolmentId = valueDes;
          break;
        case r'format_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.formatVersion = valueDes;
          break;
        case r'admission_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.admissionNumber = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAdmissionIdentifierView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAdmissionIdentifierViewBuilder();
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
