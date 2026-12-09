//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'diagnostics_admission_view.g.dart';

/// DiagnosticsAdmissionView
///
/// Properties:
/// * [environment]
/// * [provider]
/// * [enabled]
/// * [killSwitch]
/// * [sampling] - Sampling rate 0..1 (numeric(4,3) sent as a number)
/// * [region]
/// * [retentionDays]
/// * [fieldAllowlist]
/// * [admitted]
/// * [missing] - Admission items not yet evidenced
/// * [blockers]
@BuiltValue()
abstract class DiagnosticsAdmissionView
    implements
        Built<DiagnosticsAdmissionView, DiagnosticsAdmissionViewBuilder> {
  @BuiltValueField(wireName: r'environment')
  String get environment;

  @BuiltValueField(wireName: r'provider')
  String get provider;

  @BuiltValueField(wireName: r'enabled')
  bool get enabled;

  @BuiltValueField(wireName: r'kill_switch')
  bool get killSwitch;

  /// Sampling rate 0..1 (numeric(4,3) sent as a number)
  @BuiltValueField(wireName: r'sampling')
  num get sampling;

  @BuiltValueField(wireName: r'region')
  String? get region;

  @BuiltValueField(wireName: r'retention_days')
  int? get retentionDays;

  @BuiltValueField(wireName: r'field_allowlist')
  BuiltList<String> get fieldAllowlist;

  @BuiltValueField(wireName: r'admitted')
  bool get admitted;

  /// Admission items not yet evidenced
  @BuiltValueField(wireName: r'missing')
  BuiltList<String> get missing;

  @BuiltValueField(wireName: r'blockers')
  BuiltList<String> get blockers;

  DiagnosticsAdmissionView._();

  factory DiagnosticsAdmissionView([
    void updates(DiagnosticsAdmissionViewBuilder b),
  ]) = _$DiagnosticsAdmissionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DiagnosticsAdmissionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DiagnosticsAdmissionView> get serializer =>
      _$DiagnosticsAdmissionViewSerializer();
}

class _$DiagnosticsAdmissionViewSerializer
    implements PrimitiveSerializer<DiagnosticsAdmissionView> {
  @override
  final Iterable<Type> types = const [
    DiagnosticsAdmissionView,
    _$DiagnosticsAdmissionView,
  ];

  @override
  final String wireName = r'DiagnosticsAdmissionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DiagnosticsAdmissionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'environment';
    yield serializers.serialize(
      object.environment,
      specifiedType: const FullType(String),
    );
    yield r'provider';
    yield serializers.serialize(
      object.provider,
      specifiedType: const FullType(String),
    );
    yield r'enabled';
    yield serializers.serialize(
      object.enabled,
      specifiedType: const FullType(bool),
    );
    yield r'kill_switch';
    yield serializers.serialize(
      object.killSwitch,
      specifiedType: const FullType(bool),
    );
    yield r'sampling';
    yield serializers.serialize(
      object.sampling,
      specifiedType: const FullType(num),
    );
    yield r'region';
    yield object.region == null
        ? null
        : serializers.serialize(
            object.region,
            specifiedType: const FullType.nullable(String),
          );
    yield r'retention_days';
    yield object.retentionDays == null
        ? null
        : serializers.serialize(
            object.retentionDays,
            specifiedType: const FullType.nullable(int),
          );
    yield r'field_allowlist';
    yield serializers.serialize(
      object.fieldAllowlist,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'admitted';
    yield serializers.serialize(
      object.admitted,
      specifiedType: const FullType(bool),
    );
    yield r'missing';
    yield serializers.serialize(
      object.missing,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'blockers';
    yield serializers.serialize(
      object.blockers,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DiagnosticsAdmissionView object, {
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
    required DiagnosticsAdmissionViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'environment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.environment = valueDes;
          break;
        case r'provider':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.provider = valueDes;
          break;
        case r'enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.enabled = valueDes;
          break;
        case r'kill_switch':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.killSwitch = valueDes;
          break;
        case r'sampling':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.sampling = valueDes;
          break;
        case r'region':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.region = valueDes;
          break;
        case r'retention_days':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.retentionDays = valueDes;
          break;
        case r'field_allowlist':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.fieldAllowlist.replace(valueDes);
          break;
        case r'admitted':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.admitted = valueDes;
          break;
        case r'missing':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.missing.replace(valueDes);
          break;
        case r'blockers':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.blockers.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DiagnosticsAdmissionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DiagnosticsAdmissionViewBuilder();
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
