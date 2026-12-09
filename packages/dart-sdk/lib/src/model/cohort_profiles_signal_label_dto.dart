//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_profiles_signal_label_dto.g.dart';

/// CohortProfilesSignalLabelDto
///
/// Properties:
/// * [name]
/// * [allowedValues] - Closed label values (bounded cardinality)
@BuiltValue()
abstract class CohortProfilesSignalLabelDto
    implements
        Built<
          CohortProfilesSignalLabelDto,
          CohortProfilesSignalLabelDtoBuilder
        > {
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Closed label values (bounded cardinality)
  @BuiltValueField(wireName: r'allowed_values')
  BuiltList<String> get allowedValues;

  CohortProfilesSignalLabelDto._();

  factory CohortProfilesSignalLabelDto([
    void updates(CohortProfilesSignalLabelDtoBuilder b),
  ]) = _$CohortProfilesSignalLabelDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortProfilesSignalLabelDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortProfilesSignalLabelDto> get serializer =>
      _$CohortProfilesSignalLabelDtoSerializer();
}

class _$CohortProfilesSignalLabelDtoSerializer
    implements PrimitiveSerializer<CohortProfilesSignalLabelDto> {
  @override
  final Iterable<Type> types = const [
    CohortProfilesSignalLabelDto,
    _$CohortProfilesSignalLabelDto,
  ];

  @override
  final String wireName = r'CohortProfilesSignalLabelDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortProfilesSignalLabelDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'allowed_values';
    yield serializers.serialize(
      object.allowedValues,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortProfilesSignalLabelDto object, {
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
    required CohortProfilesSignalLabelDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'allowed_values':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.allowedValues.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortProfilesSignalLabelDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortProfilesSignalLabelDtoBuilder();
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
