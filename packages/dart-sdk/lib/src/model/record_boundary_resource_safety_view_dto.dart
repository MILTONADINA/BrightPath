//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_resource_safety_view_dto.g.dart';

/// RecordBoundaryResourceSafetyViewDto
///
/// Properties:
/// * [kind]
/// * [evidenceRef]
/// * [expiresOn]
/// * [label]
/// * [satisfiesSafetyGate] - Always false: a definition never satisfies the safety gate
@BuiltValue()
abstract class RecordBoundaryResourceSafetyViewDto
    implements
        Built<
          RecordBoundaryResourceSafetyViewDto,
          RecordBoundaryResourceSafetyViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'kind')
  String get kind;

  @BuiltValueField(wireName: r'evidence_ref')
  String? get evidenceRef;

  @BuiltValueField(wireName: r'expires_on')
  String? get expiresOn;

  @BuiltValueField(wireName: r'label')
  RecordBoundaryResourceSafetyViewDtoLabelEnum get label;
  // enum labelEnum {  UNVERIFIED,  EXPIRED,  };

  /// Always false: a definition never satisfies the safety gate
  @BuiltValueField(wireName: r'satisfies_safety_gate')
  bool get satisfiesSafetyGate;

  RecordBoundaryResourceSafetyViewDto._();

  factory RecordBoundaryResourceSafetyViewDto([
    void updates(RecordBoundaryResourceSafetyViewDtoBuilder b),
  ]) = _$RecordBoundaryResourceSafetyViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryResourceSafetyViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryResourceSafetyViewDto> get serializer =>
      _$RecordBoundaryResourceSafetyViewDtoSerializer();
}

class _$RecordBoundaryResourceSafetyViewDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryResourceSafetyViewDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryResourceSafetyViewDto,
    _$RecordBoundaryResourceSafetyViewDto,
  ];

  @override
  final String wireName = r'RecordBoundaryResourceSafetyViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryResourceSafetyViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(String),
    );
    if (object.evidenceRef != null) {
      yield r'evidence_ref';
      yield serializers.serialize(
        object.evidenceRef,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.expiresOn != null) {
      yield r'expires_on';
      yield serializers.serialize(
        object.expiresOn,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'label';
    yield serializers.serialize(
      object.label,
      specifiedType: const FullType(
        RecordBoundaryResourceSafetyViewDtoLabelEnum,
      ),
    );
    yield r'satisfies_safety_gate';
    yield serializers.serialize(
      object.satisfiesSafetyGate,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundaryResourceSafetyViewDto object, {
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
    required RecordBoundaryResourceSafetyViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.kind = valueDes;
          break;
        case r'evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.evidenceRef = valueDes;
          break;
        case r'expires_on':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.expiresOn = valueDes;
          break;
        case r'label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundaryResourceSafetyViewDtoLabelEnum,
                    ),
                  )
                  as RecordBoundaryResourceSafetyViewDtoLabelEnum;
          result.label = valueDes;
          break;
        case r'satisfies_safety_gate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.satisfiesSafetyGate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundaryResourceSafetyViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryResourceSafetyViewDtoBuilder();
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

class RecordBoundaryResourceSafetyViewDtoLabelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'UNVERIFIED')
  static const RecordBoundaryResourceSafetyViewDtoLabelEnum UNVERIFIED =
      _$recordBoundaryResourceSafetyViewDtoLabelEnum_UNVERIFIED;
  @BuiltValueEnumConst(wireName: r'EXPIRED')
  static const RecordBoundaryResourceSafetyViewDtoLabelEnum EXPIRED =
      _$recordBoundaryResourceSafetyViewDtoLabelEnum_EXPIRED;

  static Serializer<RecordBoundaryResourceSafetyViewDtoLabelEnum>
  get serializer => _$recordBoundaryResourceSafetyViewDtoLabelEnumSerializer;

  const RecordBoundaryResourceSafetyViewDtoLabelEnum._(String name)
    : super(name);

  static BuiltSet<RecordBoundaryResourceSafetyViewDtoLabelEnum> get values =>
      _$recordBoundaryResourceSafetyViewDtoLabelEnumValues;
  static RecordBoundaryResourceSafetyViewDtoLabelEnum valueOf(String name) =>
      _$recordBoundaryResourceSafetyViewDtoLabelEnumValueOf(name);
}
