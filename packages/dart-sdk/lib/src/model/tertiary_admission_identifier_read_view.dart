//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_admission_identifier_read_view.g.dart';

/// TertiaryAdmissionIdentifierReadView
///
/// Properties:
/// * [enrolmentId]
/// * [admissionNumber] - Null until the server allocates it after the enrolment commits
/// * [formatVersion]
/// * [allocatedAt]
@BuiltValue()
abstract class TertiaryAdmissionIdentifierReadView
    implements
        Built<
          TertiaryAdmissionIdentifierReadView,
          TertiaryAdmissionIdentifierReadViewBuilder
        > {
  @BuiltValueField(wireName: r'enrolment_id')
  String get enrolmentId;

  /// Null until the server allocates it after the enrolment commits
  @BuiltValueField(wireName: r'admission_number')
  String? get admissionNumber;

  @BuiltValueField(wireName: r'format_version')
  String? get formatVersion;

  @BuiltValueField(wireName: r'allocated_at')
  DateTime? get allocatedAt;

  TertiaryAdmissionIdentifierReadView._();

  factory TertiaryAdmissionIdentifierReadView([
    void updates(TertiaryAdmissionIdentifierReadViewBuilder b),
  ]) = _$TertiaryAdmissionIdentifierReadView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAdmissionIdentifierReadViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAdmissionIdentifierReadView> get serializer =>
      _$TertiaryAdmissionIdentifierReadViewSerializer();
}

class _$TertiaryAdmissionIdentifierReadViewSerializer
    implements PrimitiveSerializer<TertiaryAdmissionIdentifierReadView> {
  @override
  final Iterable<Type> types = const [
    TertiaryAdmissionIdentifierReadView,
    _$TertiaryAdmissionIdentifierReadView,
  ];

  @override
  final String wireName = r'TertiaryAdmissionIdentifierReadView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAdmissionIdentifierReadView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'enrolment_id';
    yield serializers.serialize(
      object.enrolmentId,
      specifiedType: const FullType(String),
    );
    yield r'admission_number';
    yield object.admissionNumber == null
        ? null
        : serializers.serialize(
            object.admissionNumber,
            specifiedType: const FullType.nullable(String),
          );
    yield r'format_version';
    yield object.formatVersion == null
        ? null
        : serializers.serialize(
            object.formatVersion,
            specifiedType: const FullType.nullable(String),
          );
    yield r'allocated_at';
    yield object.allocatedAt == null
        ? null
        : serializers.serialize(
            object.allocatedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAdmissionIdentifierReadView object, {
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
    required TertiaryAdmissionIdentifierReadViewBuilder result,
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
        case r'admission_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.admissionNumber = valueDes;
          break;
        case r'format_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.formatVersion = valueDes;
          break;
        case r'allocated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.allocatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAdmissionIdentifierReadView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAdmissionIdentifierReadViewBuilder();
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
