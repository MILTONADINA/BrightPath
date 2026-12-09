//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_lead_conversion_view.g.dart';

/// AdmissionsLeadConversionView
///
/// Properties:
/// * [id]
/// * [leadId]
/// * [applicationId]
/// * [applicationState]
/// * [createdAt]
@BuiltValue()
abstract class AdmissionsLeadConversionView
    implements
        Built<
          AdmissionsLeadConversionView,
          AdmissionsLeadConversionViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'lead_id')
  String get leadId;

  @BuiltValueField(wireName: r'application_id')
  String get applicationId;

  @BuiltValueField(wireName: r'application_state')
  AdmissionsLeadConversionViewApplicationStateEnum get applicationState;
  // enum applicationStateEnum {  DRAFT,  };

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AdmissionsLeadConversionView._();

  factory AdmissionsLeadConversionView([
    void updates(AdmissionsLeadConversionViewBuilder b),
  ]) = _$AdmissionsLeadConversionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsLeadConversionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsLeadConversionView> get serializer =>
      _$AdmissionsLeadConversionViewSerializer();
}

class _$AdmissionsLeadConversionViewSerializer
    implements PrimitiveSerializer<AdmissionsLeadConversionView> {
  @override
  final Iterable<Type> types = const [
    AdmissionsLeadConversionView,
    _$AdmissionsLeadConversionView,
  ];

  @override
  final String wireName = r'AdmissionsLeadConversionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsLeadConversionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'lead_id';
    yield serializers.serialize(
      object.leadId,
      specifiedType: const FullType(String),
    );
    yield r'application_id';
    yield serializers.serialize(
      object.applicationId,
      specifiedType: const FullType(String),
    );
    yield r'application_state';
    yield serializers.serialize(
      object.applicationState,
      specifiedType: const FullType(
        AdmissionsLeadConversionViewApplicationStateEnum,
      ),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdmissionsLeadConversionView object, {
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
    required AdmissionsLeadConversionViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'lead_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.leadId = valueDes;
          break;
        case r'application_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.applicationId = valueDes;
          break;
        case r'application_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AdmissionsLeadConversionViewApplicationStateEnum,
                    ),
                  )
                  as AdmissionsLeadConversionViewApplicationStateEnum;
          result.applicationState = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdmissionsLeadConversionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsLeadConversionViewBuilder();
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

class AdmissionsLeadConversionViewApplicationStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DRAFT')
  static const AdmissionsLeadConversionViewApplicationStateEnum DRAFT =
      _$admissionsLeadConversionViewApplicationStateEnum_DRAFT;

  static Serializer<AdmissionsLeadConversionViewApplicationStateEnum>
  get serializer =>
      _$admissionsLeadConversionViewApplicationStateEnumSerializer;

  const AdmissionsLeadConversionViewApplicationStateEnum._(String name)
    : super(name);

  static BuiltSet<AdmissionsLeadConversionViewApplicationStateEnum>
  get values => _$admissionsLeadConversionViewApplicationStateEnumValues;
  static AdmissionsLeadConversionViewApplicationStateEnum valueOf(
    String name,
  ) => _$admissionsLeadConversionViewApplicationStateEnumValueOf(name);
}
